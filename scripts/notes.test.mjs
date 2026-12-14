import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanText, extractBars, extractParts, makeSongResolver, parseNote } from './notes-parse.mjs';
import { buildNotes } from './build-notes.mjs';

const aliases = { '푸른언덕': '푸른 언덕' };
const resolve = makeSongResolver(['푸른 언덕', '작은 배'], aliases);

// 형식 검증용으로 지어낸 가상 샘플
const SAMPLE = `\\#연습 \\#20990101

🎼 1월 1일 연습 리뷰
━━━━━━━━━━━━
📋 연습 개요
첫 줄이에요.
둘째 줄이에요\\.
🎵 연습곡
발성
푸른언덕

🔑 오늘의 키워드
숨 · 박자
━━━━━━━━━━━━
✍️ 연습 요약

🧘 발성
어깨 힘 빼기

💌 푸른언덕 (가장 많이 본 곡)
3\\~8마디는 이어서
알토는 조금 크게
12마디 남성은 천천히
소프라노 세컨은 작게

🍀 모르는 노래
아무 말
━━━━━━━━━━━━
📌 알림사항
🎻 의자 가져오기
━━━━━━━━━━━━
💬 연습 한줄 요약
숨 먼저
`;

test('이스케이프·줄 끝 공백 제거', () => {
  assert.equal(cleanText('3\\~8마디\\.  \n\\#태그  '), '3~8마디.\n#태그\n');
});

test('구역 분리, 곡 블록, 별칭, tag', () => {
  const { note, unknown } = parseNote(SAMPLE, { resolve });
  assert.equal(note.title, '1월 1일 연습 리뷰');
  assert.equal(note.overview, '첫 줄이에요. 둘째 줄이에요.');
  assert.deepEqual(note.songsPracticed, ['발성', '푸른 언덕']);
  assert.deepEqual(note.keywords, ['숨', '박자']);
  assert.deepEqual(note.songs.map((s) => [s.song, s.tag, s.items.length]), [['발성', null, 1], ['푸른 언덕', '가장 많이 본 곡', 4]]);
  assert.deepEqual(note.notices, ['🎻 의자 가져오기']);
  assert.equal(note.oneLine, '숨 먼저');
  assert.deepEqual(unknown, ['모르는 노래']);
  assert.deepEqual(note.songs[1].items.map((i) => [i.bars, i.parts]), [
    [[3, 8], null], [null, ['A']], [[12, 12], ['T', 'B']], [null, ['S2']],
  ]);
});

test('마크다운 제목 뒤 빈 줄·글머리표', () => {
  const md = '## ✍️ 연습 요약\n\n### 💌 **작은 배**\n\n- 첫 항목\n- 둘째 항목\n\n---\n\n## 📌 알림사항\n- 안내\n';
  const { note, unknown } = parseNote(md, { resolve });
  assert.deepEqual(note.songs.map((s) => [s.song, s.items.map((i) => i.text)]), [['작은 배', ['첫 항목', '둘째 항목']]]);
  assert.deepEqual(note.notices, ['안내']);
  assert.deepEqual(unknown, []);
});

test('마디 추출: 처음 나오는 표기', () => {
  assert.deepEqual(extractBars('10~17마디와 20마디'), [10, 17]);
  assert.deepEqual(extractBars('93마디는 6박까지'), [93, 93]);
  assert.equal(extractBars('두 마디를 연결'), null);
});

test('성부는 문장 첫머리만 인식', () => {
  assert.deepEqual(extractParts('2nd 소프라노는 가볍게'), ['S2']);
  assert.deepEqual(extractParts('72~80마디 알토는 둥'), ['A']);
  assert.deepEqual(extractParts('알토와 테너는 함께'), ['A', 'T']);
  assert.deepEqual(extractParts('여성 솔로'), ['S', 'A']);
  assert.equal(extractParts('입 모양 유지하기. 소프라노는 올리면서'), null);
});

// ---- 수집 ----
const files = {
  d1: [
    { id: 'old', name: '990101_요약.txt', modifiedTime: '2099-01-02T00:00:00Z' },
    { id: 'new', name: '990101_요약_수정.md', modifiedTime: '2099-01-03T00:00:00Z' },
    { id: 'img', name: '표지.png', modifiedTime: '2099-01-04T00:00:00Z' },
  ],
};
const source = {
  listFolders: async () => [{ id: 'd1', name: '990101' }, { id: 'd2', name: '990108' }, { id: 'raw', name: '00.녹취원본' }],
  listNotes: async (id) => files[id] ?? [],
  read: async (id) => (id === 'new' ? SAMPLE : assert.fail(`읽으면 안 되는 파일: ${id}`)),
};

test('txt·md 중 최신 수정본을 쓰고 경고', async () => {
  const r = await buildNotes(source, { resolve, excludeFolders: ['00.녹취원본'] });
  assert.equal(r.notes.length, 1);
  assert.equal(r.notes[0].date, '2099-01-01');
  assert.equal(r.notes[0].sourceUrl, 'https://drive.google.com/file/d/new/view');
  assert.deepEqual(r.unparsed, [{ date: '2099-01-01', heading: '모르는 노래' }]);
  assert.equal(r.warnings.length, 1);
  assert.ok(r.texts['2099-01-01'].includes('3~8마디'));
});

test('날짜 폴더가 하나도 없으면 실패(기존 파일 보호)', async () => {
  await assert.rejects(buildNotes({ ...source, listFolders: async () => [] }, { resolve }));
});
