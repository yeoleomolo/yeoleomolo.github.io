// data/focus-songs.txt 의 각 곡이 data/tracks.json 에 있는지 검사한다.
// 음원이 없는 곡은 경고만 출력한다 (종료 코드는 항상 0 — 빌드를 실패시키지 않는다).
import { readFile, appendFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 한 줄에 한 곡. '#'으로 시작하는 줄과 빈 줄은 무시, 앞뒤 공백 제거, 별칭은 공식 곡명으로 변환, 중복 제거
export function parseFocus(text, aliases = {}) {
  const names = (text ?? '').split(/\r?\n/).map((l) => l.trim().normalize('NFC')).filter((l) => l && !l.startsWith('#'));
  const al = Object.fromEntries(Object.entries(aliases).map(([k, v]) => [k.normalize('NFC'), v.normalize('NFC')]));
  return [...new Set(names.map((n) => al[n] ?? n))];
}

// 음원이 없는 집중노래 목록
export function findMissing(focus, tracks) {
  const have = new Set(tracks.map((t) => t.song));
  return focus.filter((s) => !have.has(s));
}

async function readOptional(file) {
  try { return await readFile(path.join(ROOT, file), 'utf8'); } catch { return null; }
}

async function main() {
  const text = await readOptional('data/focus-songs.txt');
  if (text === null) { console.log('집중노래 목록(data/focus-songs.txt)이 없어 검사를 건너뜁니다.'); return; }
  const aliases = JSON.parse((await readOptional('data/song-aliases.json')) ?? '{}');
  const tracks = JSON.parse((await readOptional('data/tracks.json')) ?? '{"tracks":[]}').tracks;

  const focus = parseFocus(text, aliases);
  const missing = findMissing(focus, tracks);
  const line = missing.length
    ? `- 집중노래 중 음원 없는 곡: ${missing.join(', ')}`
    : `- 집중노래 ${focus.length}곡 모두 음원이 있습니다.`;
  console.log(`## 집중노래 검증\n${line}`);
  if (missing.length) console.warn(`경고: 집중노래 중 음원 없는 곡: ${missing.join(', ')}`);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `## 집중노래 검증\n${line}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(0); }); // 검증 오류도 빌드는 실패시키지 않는다
}
