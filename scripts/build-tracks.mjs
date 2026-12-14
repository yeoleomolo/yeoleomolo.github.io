// 구글드라이브 날짜 폴더의 mp3 목록을 읽어 data/tracks.json 을 만든다.
// 환경변수: DRIVE_ROOT_FOLDER_ID (필수), GOOGLE_API_KEY 또는 GDRIVE_SA_JSON (둘 중 하나)
// 실행: node scripts/build-tracks.mjs
import { readFile, writeFile, mkdir, appendFile } from 'node:fs/promises';
import { createSign } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parseFile, folderToDate } from './parse.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://www.googleapis.com/drive/v3/files';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

// ---- 인증 ----
const b64u = (b) => Buffer.from(b).toString('base64url');

async function serviceAccountToken(json) {
  const sa = JSON.parse(json);
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64u(JSON.stringify({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/drive.readonly',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now, exp: now + 3600,
  }));
  const sig = createSign('RSA-SHA256').update(`${head}.${claim}`).sign(sa.private_key, 'base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${head}.${claim}.${sig}`,
    }),
  });
  if (!res.ok) throw new Error(`서비스 계정 토큰 발급 실패: ${res.status}`);
  return (await res.json()).access_token;
}

// 인증 방식 A(API 키)를 우선하고, 없으면 B(서비스 계정)를 쓴다.
export async function makeAuth(env) {
  if (env.GOOGLE_API_KEY) return { query: { key: env.GOOGLE_API_KEY }, headers: {} };
  if (env.GDRIVE_SA_JSON) {
    const token = await serviceAccountToken(env.GDRIVE_SA_JSON);
    return { query: {}, headers: { Authorization: `Bearer ${token}` } };
  }
  throw new Error('GOOGLE_API_KEY 또는 GDRIVE_SA_JSON 이 필요하다.');
}

// ---- Drive 조회 (페이지네이션 처리) ----
export async function listAll(auth, q, fields) {
  const out = [];
  let pageToken;
  do {
    const params = new URLSearchParams({
      q, fields: `nextPageToken,files(${fields})`, pageSize: '1000',
      supportsAllDrives: 'true', includeItemsFromAllDrives: 'true',
      ...auth.query,
      ...(pageToken ? { pageToken } : {}),
    });
    const res = await fetch(`${API}?${params}`, { headers: auth.headers });
    if (!res.ok) throw new Error(`Drive API 오류 ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    out.push(...data.files);
    pageToken = data.nextPageToken;
  } while (pageToken);
  return out;
}

export function driveSource(auth, rootId) {
  return {
    listFolders: () => listAll(auth, `'${rootId}' in parents and mimeType = '${FOLDER_MIME}' and trashed = false`, 'id,name'),
    listMp3s: (folderId) => listAll(auth, `'${folderId}' in parents and mimeType != '${FOLDER_MIME}' and name contains '.mp3' and trashed = false`, 'id,name,modifiedTime'),
  };
}

// ---- 빌드 (소스를 주입받아 테스트 가능) ----
export async function buildTracks(source, { aliases = {}, categories = {}, excludeFolders = [], ignoreFiles = [] } = {}, now = new Date()) {
  const tracks = [];
  const unparsed = [];
  const warnings = [];
  const folders = await source.listFolders();
  const skippedFolders = [];
  const excluded = [];
  const ignored = []; // 명시적으로 무시한 파일 (unparsed에 넣지 않음)

  for (const folder of folders) {
    // 명시적 제외 폴더는 수집하지 않고 unparsed에도 넣지 않는다.
    if (excludeFolders.map((n) => n.normalize('NFC')).includes(folder.name.normalize('NFC'))) { excluded.push(folder.name); continue; }
    // 날짜 폴더(YYMMDD)가 아니면 건너뛴다.
    const folderDate = folderToDate(folder.name);
    if (!folderDate) { skippedFolders.push(folder.name); continue; }

    for (const f of await source.listMp3s(folder.id)) {
      // 무시 목록에 있는 파일은 파싱하지 않고 건수만 센다.
      if (ignoreFiles.map((n) => n.normalize('NFC')).includes(f.name.normalize('NFC'))) { ignored.push(`${folder.name}/${f.name}`); continue; }
      const p = parseFile(f.name, { aliases, categories, folderDate });
      if (!p) { unparsed.push({ file: f.name, folder: folder.name }); continue; }
      if (!p.dateFromFolder && p.date !== folderDate) warnings.push(`날짜 불일치: ${folder.name}/${f.name} (파일 ${p.date})`);
      tracks.push({
        id: f.id, file: f.name, date: p.date, track: p.track, song: p.song, category: p.category,
        bars: p.bars, barsEndIsFinal: p.barsEndIsFinal, full: p.full, parts: p.parts, voices: p.voices, divisi: p.divisi, kind: p.kind,
        url: `https://drive.google.com/file/d/${f.id}/view`,
      });
    }
  }

  // 같은 날짜에서는 트랙번호 순, 번호 없는 트랙(null)은 맨 끝
  tracks.sort((a, b) => a.date.localeCompare(b.date) || (a.track ?? Infinity) - (b.track ?? Infinity));
  return {
    generatedAt: now.toISOString(), tracks, unparsed, warnings, ignored,
    folderStats: { total: folders.length, dated: folders.length - skippedFolders.length - excluded.length, skipped: skippedFolders, excluded },
  };
}

// ---- 실행 ----
async function main() {
  const rootId = process.env.DRIVE_ROOT_FOLDER_ID;
  if (!rootId) throw new Error('DRIVE_ROOT_FOLDER_ID 가 필요하다.');
  const aliases = JSON.parse(await readFile(path.join(ROOT, 'data/song-aliases.json'), 'utf8'));
  const config = JSON.parse(await readFile(path.join(ROOT, 'data/tracks-config.json'), 'utf8'));
  const auth = await makeAuth(process.env);

  const { warnings, folderStats, ignored, ...result } = await buildTracks(driveSource(auth, rootId), { aliases, categories: config.categories, excludeFolders: config.excludeFolders, ignoreFiles: config.ignoreFiles });
  await mkdir(path.join(ROOT, 'data'), { recursive: true });
  await writeFile(path.join(ROOT, 'data/tracks.json'), JSON.stringify(result, null, 2) + '\n');

  // 요약: 날짜별 트랙 수와 파싱 실패 목록 (실패가 있어도 빌드는 성공)
  const byDate = {};
  for (const t of result.tracks) byDate[t.date] = (byDate[t.date] || 0) + 1;
  const lines = [
    `## 수업음원 목록 갱신`,
    `- 루트 아래 폴더 ${folderStats.total}개, 날짜 폴더 ${folderStats.dated}개, 건너뜀 ${folderStats.skipped.length}개${folderStats.skipped.length ? ` (${folderStats.skipped.join(', ')})` : ''}`,
    `- 제외 폴더: ${folderStats.excluded.length ? folderStats.excluded.join(', ') : '없음'}`,
    `- 무시 ${ignored.length}건${ignored.length ? ` (${ignored.join(', ')})` : ''}`,
    `- 전체 ${result.tracks.length}곡, 파싱 실패 ${result.unparsed.length}건`,
    ...Object.entries(byDate).map(([d, n]) => `- ${d}: ${n}개`),
    ...(result.unparsed.length ? ['', '### 파싱 실패', ...result.unparsed.map((u) => `- ${u.folder}/${u.file}`)] : []),
    ...(warnings.length ? ['', '### 경고', ...warnings.map((w) => `- ${w}`)] : []),
  ];
  console.log(lines.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
