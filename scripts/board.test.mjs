import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBoardName, makeId, cleanBody, extractTitleTags, makePost } from './board-parse.mjs';
import { buildBoard } from './build-board.mjs';

// 형식 검증용으로 지어낸 가상 샘플
const SAMPLE = `\\#정기연습리뷰 \\#공지

📣 1월 1일 가상 연습 안내 \\(테스트\\)
참석: 모두 \\~ 환영\\!   
둘째 줄\\.
`;

test('파일명 규칙', () => {
  assert.deepEqual(parseBoardName('990101_안내.txt'), { date: '2099-01-01', yymmdd: '990101' });
  assert.ok(parseBoardName('990101_안내.md'));
  assert.equal(parseBoardName('안내.txt'), null);
  assert.equal(parseBoardName('990101_안내.pdf'), null);
  assert.equal(parseBoardName('990101_안내.txt의 사본'), null);
  assert.equal(parseBoardName('991301_안내.txt'), null);
});

test('id는 날짜-해시6자, 같은 이름이면 같다', () => {
  assert.match(makeId('990101_안내.txt', '990101'), /^990101-[0-9a-f]{6}$/);
  assert.equal(makeId('990101_안내.txt', '990101'), makeId('990101_안내.txt', '990101'));
  assert.notEqual(makeId('990101_가.txt', '990101'), makeId('990101_나.txt', '990101'));
});

test('이스케이프·줄 끝 공백 제거, 줄바꿈 유지', () => {
  const b = cleanBody(SAMPLE);
  assert.ok(b.includes('(테스트)') && b.includes('참석: 모두 ~ 환영!\n') && b.includes('둘째 줄.'));
  assert.ok(!b.includes('\\'));
  assert.ok(b.startsWith('#정기연습리뷰 #공지'));
});

test('제목은 태그 줄·이모지 제외, 태그는 별도', () => {
  const { title, tags } = extractTitleTags(cleanBody(SAMPLE));
  assert.equal(title, '1월 1일 가상 연습 안내 (테스트)');
  assert.deepEqual(tags, ['정기연습리뷰', '공지']);
});

test('makePost', () => {
  const p = makePost({ id: 'X1', name: '990101_안내.txt' }, SAMPLE);
  assert.equal(p.date, '2099-01-01');
  assert.equal(p.sourceUrl, 'https://drive.google.com/file/d/X1/view');
  assert.equal(makePost({ id: 'X', name: 'bad.txt' }, SAMPLE), null);
});

test('buildBoard: 규칙 밖 파일은 경고, 최신순, 같은 날짜 여러 건 모두 게시', async () => {
  const files = [
    { id: 'a', name: '990101_가.txt' }, { id: 'b', name: '990101_나.txt' },
    { id: 'c', name: '990202_다.md' }, { id: 'd', name: '990101_가.txt의 사본' },
  ];
  const source = { listFolder: async () => files, read: async (id) => `${id} 제목\n본문` };
  const { posts, warnings } = await buildBoard(source, '공지');
  assert.deepEqual(posts.map((p) => p.date), ['2099-02-02', '2099-01-01', '2099-01-01']);
  assert.equal(warnings.length, 1);
  assert.ok(warnings[0].includes('사본'));
});

test('화이트리스트: 설정 밖 폴더는 열지 않는다', async () => {
  const { driveBoardSource } = await import('./build-board.mjs');
  const opened = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const q = new URL(url).searchParams.get('q');
    opened.push(q);
    const files = q.includes("in parents and mimeType = 'application/vnd.google-apps.folder'") && q.startsWith("'SITE'")
      ? [{ id: 'f1', name: '공지' }, { id: 'f2', name: '단원명부' }, { id: 'f3', name: '회비' }] : [];
    return { ok: true, json: async () => ({ files }) };
  };
  try {
    await driveBoardSource({ query: {}, headers: {} }, 'SITE').listFolder('공지');
  } finally { globalThis.fetch = realFetch; }
  assert.ok(opened.some((q) => q.startsWith("'f1'")));
  assert.ok(!opened.some((q) => q.startsWith("'f2'") || q.startsWith("'f3'")));
});

test('폴더가 없으면 오류(기존 파일 유지)', async () => {
  await assert.rejects(buildBoard({ listFolder: async () => null }, '공지'), /찾지 못했다/);
});
