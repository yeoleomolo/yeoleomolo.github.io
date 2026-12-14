// 날짜 폴더의 연습해설 하위 폴더(.txt·.md)를 읽어 data/notes.json 과 data/notes/<날짜>.txt 를 만든다.
// 환경변수는 build-tracks.mjs 와 같다. 실행: node scripts/build-notes.mjs
import { readFile, writeFile, mkdir, appendFile, readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { folderToDate } from './parse.mjs';
import { parseNote, cleanText, makeSongResolver } from './notes-parse.mjs';
import { makeAuth, listAll } from './build-tracks.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://www.googleapis.com/drive/v3/files';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const nfc = (s) => s.normalize('NFC');

export function driveNotesSource(auth, rootId, notesFolder) {
  const children = (id, extra, fields) => listAll(auth, `'${id}' in parents and ${extra} and trashed = false`, fields);
  return {
    listFolders: () => children(rootId, `mimeType = '${FOLDER_MIME}'`, 'id,name'),
    // 폴더 이름은 분해형(NFD)일 수 있어 조회 후 비교한다.
    listNotes: async (folderId) => {
      const subs = (await children(folderId, `mimeType = '${FOLDER_MIME}'`, 'id,name')).filter((f) => nfc(f.name) === nfc(notesFolder));
      const lists = await Promise.all(subs.map((s) => children(s.id, `mimeType != '${FOLDER_MIME}'`, 'id,name,modifiedTime')));
      return lists.flat();
    },
    read: async (id) => {
      const params = new URLSearchParams({ alt: 'media', supportsAllDrives: 'true', ...auth.query });
      const res = await fetch(`${API}/${id}?${params}`, { headers: auth.headers });
      if (!res.ok) throw new Error(`Drive 내려받기 오류 ${res.status}`);
      return res.text();
    },
  };
}

export async function buildNotes(source, { resolve, excludeFolders = [] }, now = new Date()) {
  const folders = (await source.listFolders())
    .filter((f) => !excludeFolders.map(nfc).includes(nfc(f.name)) && folderToDate(f.name));
  if (!folders.length) throw new Error('날짜 폴더를 찾지 못했다. 기존 해설 파일을 그대로 둔다.');

  // 날짜는 파일명 앞 6자리(YYMMDD), 없으면 폴더명
  const byDate = {};
  for (const folder of folders) {
    for (const f of await source.listNotes(folder.id)) {
      if (!/\.(txt|md)$/i.test(f.name)) continue;
      const date = folderToDate(f.name.slice(0, 6)) ?? folderToDate(folder.name);
      (byDate[date] = byDate[date] || []).push(f);
    }
  }

  const notes = [];
  const unparsed = [];
  const warnings = [];
  const texts = {};
  for (const date of Object.keys(byDate).sort()) {
    const [pick, ...rest] = byDate[date].sort((a, b) => b.modifiedTime.localeCompare(a.modifiedTime));
    if (rest.length) warnings.push(`${date}: 해설 파일 ${rest.length + 1}개 — 최신 수정본 ${pick.name} 사용`);
    const raw = await source.read(pick.id);
    const { note, unknown } = parseNote(raw, { resolve });
    unparsed.push(...unknown.map((heading) => ({ date, heading })));
    if (!note) continue;
    notes.push({ date, ...note, sourceUrl: `https://drive.google.com/file/d/${pick.id}/view` });
    texts[date] = cleanText(raw);
  }
  return { generatedAt: now.toISOString(), notes, unparsed, warnings, texts };
}

const readOptional = (file) => readFile(path.join(ROOT, file), 'utf8').catch(() => null);
const without = (json) => JSON.stringify({ ...json, generatedAt: undefined });

async function main() {
  const rootId = process.env.DRIVE_ROOT_FOLDER_ID;
  if (!rootId) throw new Error('DRIVE_ROOT_FOLDER_ID 가 필요하다.');
  const json = async (file, fallback) => JSON.parse((await readOptional(file)) ?? fallback);
  const aliases = await json('data/song-aliases.json', '{}');
  const config = await json('data/tracks-config.json', '{}');
  const { tracks } = await json('data/tracks.json', '{"tracks":[]}');
  const resolve = makeSongResolver(tracks.map((t) => t.song), aliases);

  const auth = await makeAuth(process.env);
  const source = driveNotesSource(auth, rootId, config.notesFolder ?? '00.연습해설');
  const { warnings, texts, ...result } = await buildNotes(source, { resolve, excludeFolders: config.excludeFolders });

  // 내용이 같으면 파일을 쓰지 않는다 (generatedAt 제외).
  const old = await json('data/notes.json', 'null');
  if (!old || without(old) !== without(result)) {
    await writeFile(path.join(ROOT, 'data/notes.json'), JSON.stringify(result, null, 2) + '\n');
  }
  const dir = path.join(ROOT, 'data/notes');
  await mkdir(dir, { recursive: true });
  for (const [date, text] of Object.entries(texts)) {
    if ((await readOptional(`data/notes/${date}.txt`)) !== text) await writeFile(path.join(dir, `${date}.txt`), text);
  }
  for (const name of await readdir(dir)) { // 드라이브에서 사라진 날짜의 원문은 지운다
    if (/^\d{4}-\d{2}-\d{2}\.txt$/.test(name) && !(name.slice(0, 10) in texts)) await rm(path.join(dir, name));
  }

  const lines = [
    '## 연습 해설 갱신',
    `- 해설 ${result.notes.length}건, 인식하지 못한 제목 ${result.unparsed.length}건`,
    ...result.notes.map((n) => `- ${n.date}: 곡 블록 ${n.songs.length}개, 알림 ${n.notices.length}건`),
    ...result.unparsed.map((u) => `- 미인식: ${u.date} ${u.heading}`),
    ...warnings.map((w) => `- 경고: ${w}`),
  ];
  console.log(lines.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
