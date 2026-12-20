// 게시판(공지·노트) 원문 파싱. 순수 함수만 둔다.
import { createHash } from 'node:crypto';
import { folderToDate } from './parse.mjs';

// 파일명 규칙: YYMMDD_로 시작, .txt 또는 .md. 맞지 않으면 null.
export function parseBoardName(name) {
  const n = String(name).normalize('NFC');
  const m = /^(\d{6})_.+\.(txt|md)$/.exec(n);
  if (!m) return null;
  const date = folderToDate(m[1]);
  if (!date || Number.isNaN(Date.parse(date))) return null;
  return { date, yymmdd: m[1] };
}

// id = YYMMDD-<파일명 해시 6자>
export function makeId(name, yymmdd) {
  return `${yymmdd}-${createHash('sha1').update(String(name).normalize('NFC')).digest('hex').slice(0, 6)}`;
}

// 텔레그램 MarkdownV2 이스케이프 제거, 줄 끝 공백 제거. 줄바꿈·이모지는 그대로 둔다.
export function cleanBody(raw) {
  return String(raw).replace(/^﻿/, '').normalize('NFC').split(/\r?\n/)
    .map((l) => l.replace(/\\([_*[\]()~`>#+\-=|{}.!\\])/g, '$1').replace(/\s+$/, ''))
    .join('\n').trim() + '\n';
}

const isTagLine = (l) => /^\s*(#[^\s#]+\s*)+$/.test(l);
// 줄 앞의 이모지·기호·공백 제거
const stripLead = (l) => l.replace(/^[^\p{L}\p{N}]+/u, '').trim();

// 제목 = 첫 번째 비어 있지 않고 해시태그만이 아닌 줄(앞 이모지 제거). 태그는 해시태그만 있는 줄에서 모은다.
export function extractTitleTags(body) {
  const tags = [];
  let title = '';
  for (const line of body.split('\n')) {
    if (!line.trim()) continue;
    if (isTagLine(line)) { tags.push(...line.trim().split(/\s+/).map((t) => t.slice(1))); continue; }
    if (!title) title = stripLead(line) || line.trim();
  }
  return { title, tags: [...new Set(tags)] };
}

// 파일 하나 → 게시글. 이름 규칙에 안 맞으면 null.
export function makePost(file, raw) {
  const info = parseBoardName(file.name);
  if (!info) return null;
  const body = cleanBody(raw);
  const { title, tags } = extractTitleTags(body);
  return {
    id: makeId(file.name, info.yymmdd), date: info.date,
    title: title || file.name.normalize('NFC').replace(/\.(txt|md)$/, ''),
    tags, body,
    sourceUrl: `https://drive.google.com/file/d/${file.id}/view`,
  };
}

// 최신순(날짜 내림차순, 같은 날은 id 순)
export const sortPosts = (posts) => [...posts].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
