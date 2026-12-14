// 연습 해설(수업요약) 원문 파서
// 구역: 연습 개요 / 연습곡 / 키워드 / 연습 요약 / 알림사항 / 한줄 요약

const HEADERS = [
  ['overview', /^(연습\s*)?개요$/],
  ['songsPracticed', /^(오늘의\s*)?연습곡$/],
  ['keywords', /^(오늘의\s*)?키워드$/],
  ['summary', /^연습\s*요약$/],
  ['notices', /^알림\s*사항$/],
  ['oneLine', /^(연습\s*)?한\s*줄\s*요약$/],
];
const DIVIDER = /^(━{3,}|-{3,}|={3,}|\*{3,}|_{3,})$/;
const LEADING_SYMBOLS = /^[^\p{L}\p{N}('"‘“\[<]+/u; // 줄 앞 이모지·기호
const PART_WORDS = [
  [/^(소프라노\s*(세컨드|세컨|2)|2nd\s*소프(라노)?)/, ['S2']],
  [/^소프라노/, ['S']],
  [/^알토/, ['A']],
  [/^테너/, ['T']],
  [/^베이스/, ['B']],
  [/^남성/, ['T', 'B']],
  [/^여성/, ['S', 'A']],
];
const PART_ORDER = ['S', 'S2', 'A', 'T', 'B'];

// 텔레그램 MarkdownV2 이스케이프, 마크다운 강조·제목 표시, 줄 끝 공백 제거
export function cleanText(raw) {
  return String(raw).replace(/^﻿/, '').normalize('NFC').split(/\r?\n/)
    .map((line) => line
      .replace(/\\([_*[\]()~`>#+\-=|{}.!\\])/g, '$1')
      .replace(/^\s*#{1,6}\s+/, '')
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/__(.+?)__/g, '$1')
      .trim())
    .join('\n').trim() + '\n';
}

const bare = (line) => line.replace(LEADING_SYMBOLS, '').trim();
const unbullet = (line) => line.replace(/^([-*+•·]\s+)/, '');

// 항목에서 처음 나오는 마디 표기. 56~61마디 → [56,61], 93마디 → [93,93]
export function extractBars(text) {
  const m = /(\d+)(?:\s*[~～–-]\s*(\d+))?\s*마디/.exec(text);
  return m ? [Number(m[1]), Number(m[2] ?? m[1])] : null;
}

// 문장 첫머리(마디 표기 뒤 포함)에 나오는 성부만 인식한다. 애매하면 null(전체).
export function extractParts(text) {
  let rest = text.replace(/^\d+(\s*[~～–-]\s*\d+)?\s*마디(는|은|부터|의|에서|에)?[\s,]*/, '');
  const found = new Set();
  for (;;) {
    const hit = PART_WORDS.find(([rx]) => rx.test(rest));
    if (!hit) break;
    hit[1].forEach((p) => found.add(p));
    rest = rest.replace(hit[0], '');
    const sep = /^\s*(·|,|\/|&|와|과|랑|이랑|하고)\s*/.exec(rest); // '알토와 테너' 처럼 이어 쓴 경우
    if (!sep) break;
    rest = rest.slice(sep[0].length);
  }
  return found.size ? PART_ORDER.filter((p) => found.has(p)) : null;
}

// 곡명 → 공식 곡명. 별칭, 띄어쓰기 차이를 허용한다. 없으면 null
export function makeSongResolver(songs, aliases = {}) {
  const key = (s) => s.normalize('NFC').replace(/\s+/g, '');
  const map = new Map();
  for (const s of ['발성', ...songs, ...Object.values(aliases)]) map.set(key(s), s.normalize('NFC'));
  for (const [from, to] of Object.entries(aliases)) map.set(key(from), to.normalize('NFC'));
  return (name) => map.get(key(name)) ?? null;
}

// 곡 제목 줄 → { name, tag }. 끝의 ( … )는 tag
function splitHeading(line) {
  const t = bare(line);
  const m = /^(.*?)\s*\(([^()]*)\)$/.exec(t);
  return m && m[1] ? { name: m[1].trim(), tag: m[2].trim() } : { name: t, tag: null };
}

function parseSongs(lines, resolve) {
  const songs = [];
  const unknown = [];
  let cur = null;
  let blank = true;
  for (const line of lines) {
    if (!line) { blank = true; continue; }
    const { name, tag } = splitHeading(unbullet(line));
    const song = resolve(name);
    // 빈 줄 다음 첫 줄이 제목이다. 단, 제목 바로 뒤의 빈 줄(항목이 아직 없음)은 이어진 것으로 본다.
    const isHeading = song || (blank && (!cur || cur.items.length > 0 || /^\p{Extended_Pictographic}/u.test(line)));
    blank = false;
    if (isHeading) {
      cur = { song, tag, items: [] };
      if (song) songs.push(cur);
      else unknown.push(bare(line));
      continue;
    }
    const text = unbullet(line);
    cur.items.push({ text, bars: extractBars(text), parts: extractParts(text) });
  }
  return { songs, unknown };
}

// 원문 → { note, unknown }. 구역을 하나도 찾지 못하면 note는 null
export function parseNote(raw, { resolve }) {
  const sections = {};
  let title = '';
  let cur = null;
  for (const line of cleanText(raw).split('\n')) {
    if (DIVIDER.test(line)) { cur = null; continue; }
    const head = bare(line).replace(/[:：]$/, '').trim();
    const found = HEADERS.find(([, rx]) => rx.test(head));
    if (found) { cur = found[0]; sections[cur] ??= []; continue; }
    if (cur) sections[cur].push(line);
    else if (!title && !Object.keys(sections).length && line && !/^#\S/.test(line)) title = bare(line);
  }
  if (!Object.keys(sections).length) return { note: null, unknown: ['(구역 없음)'] };

  const lines = (k) => (sections[k] ?? []).filter(Boolean).map(unbullet);
  const { songs, unknown } = parseSongs(sections.summary ?? [], resolve);
  return {
    note: {
      title,
      overview: lines('overview').join(' '),
      songsPracticed: lines('songsPracticed').map((s) => resolve(s) ?? s),
      keywords: lines('keywords').join(' · ').split(/\s*[·,]\s*/).filter(Boolean),
      songs,
      notices: lines('notices'),
      oneLine: lines('oneLine').join(' '),
    },
    unknown,
  };
}
