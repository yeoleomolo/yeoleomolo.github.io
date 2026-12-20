// 구글드라이브 02.Site 의 공지·노트 폴더를 읽어 data/notices.json, data/board-notes.json 을 만든다.
// 환경변수: DRIVE_SITE_FOLDER_ID + build-tracks.mjs 와 같은 인증. 실행: node scripts/build-board.mjs
import { readFile, writeFile, appendFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { makeAuth, listAll } from './build-tracks.mjs';
import { makePost, parseBoardName, sortPosts } from './board-parse.mjs';
import { parseNote, makeSongResolver } from './notes-parse.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://www.googleapis.com/drive/v3/files';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const nfc = (s) => s.normalize('NFC');

// 화이트리스트: 설정에 적힌 폴더 이름과 정확히 일치하는 하위 폴더만 연다. 02.Site 의 다른 항목은 내용을 읽지 않는다.
export function driveBoardSource(auth, siteId) {
  const children = (id, extra, fields) => listAll(auth, `'${id}' in parents and ${extra} and trashed = false`, fields);
  return {
    listFolder: async (folderName) => {
      const subs = (await children(siteId, `mimeType = '${FOLDER_MIME}'`, 'id,name')).filter((f) => nfc(f.name) === nfc(folderName));
      if (!subs.length) return null;
      return (await Promise.all(subs.map((s) => children(s.id, `mimeType != '${FOLDER_MIME}'`, 'id,name')))).flat();
    },
    read: async (id) => {
      const params = new URLSearchParams({ alt: 'media', supportsAllDrives: 'true', ...auth.query });
      const res = await fetch(`${API}/${id}?${params}`, { headers: auth.headers });
      if (!res.ok) throw new Error(`Drive 내려받기 오류 ${res.status}`);
      return res.text();
    },
  };
}

// 폴더 하나를 게시글 목록으로. withNote 면 연습노트 구조 파싱 결과(note)를 덧붙인다.
export async function buildBoard(source, folderName, { resolve, withNote = false } = {}) {
  const files = await source.listFolder(folderName);
  if (!files) throw new Error(`'${folderName}' 폴더를 찾지 못했다. 기존 파일을 그대로 둔다.`);
  const posts = [];
  const warnings = [];
  for (const f of files) {
    if (!parseBoardName(f.name)) { warnings.push(`${folderName}/${f.name}: 파일명 규칙(YYMMDD_이름.txt|md)에 맞지 않아 건너뜀`); continue; }
    const raw = await source.read(f.id);
    const post = makePost(f, raw);
    if (withNote && resolve) {
      try { const { note } = parseNote(raw, { resolve }); if (note) post.note = note; } catch { /* 파싱 실패 시 원문만 */ }
    }
    posts.push(post);
  }
  return { posts: sortPosts(posts), warnings };
}

const readOptional = (file) => readFile(path.join(ROOT, file), 'utf8').catch(() => null);

async function main() {
  const siteId = process.env.DRIVE_SITE_FOLDER_ID;
  if (!siteId) throw new Error('DRIVE_SITE_FOLDER_ID 가 필요하다.');
  const json = async (file, fallback) => JSON.parse((await readOptional(file)) ?? fallback);
  const cfg = await json('data/site-config.json', '{"noticeFolder":"공지","noteFolder":"노트"}');
  const aliases = await json('data/song-aliases.json', '{}');
  const { tracks } = await json('data/tracks.json', '{"tracks":[]}');
  const resolve = makeSongResolver(tracks.map((t) => t.song), aliases);

  const source = driveBoardSource(await makeAuth(process.env), siteId);
  const jobs = [['data/notices.json', cfg.noticeFolder, false], ['data/board-notes.json', cfg.noteFolder, true]];
  const lines = ['## 게시판(공지·노트) 갱신'];
  let failed = false;
  for (const [file, folder, withNote] of jobs) {
    try {
      const { posts, warnings } = await buildBoard(source, folder, { resolve, withNote });
      const text = JSON.stringify(posts, null, 2) + '\n';
      if ((await readOptional(file)) !== text) await writeFile(path.join(ROOT, file), text); // 같으면 쓰지 않는다
      lines.push(`- ${folder}: ${posts.length}건`, ...warnings.map((w) => `- 경고: ${w}`));
    } catch (e) { failed = true; lines.push(`- 오류(${folder}): ${e.message}`); }
  }
  console.log(lines.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
  if (failed) process.exit(1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
