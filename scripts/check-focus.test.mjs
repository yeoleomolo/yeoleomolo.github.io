import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFocus, findMissing } from './check-focus.mjs';

test('주석·빈 줄 무시, 공백 제거, CRLF 허용, 순서 유지', () => {
  const text = '# 집중노래\r\n\r\n  편지  \r\n못잊어\n# 끝\n';
  assert.deepEqual(parseFocus(text), ['편지', '못잊어']);
});

test('별칭은 공식 곡명으로 바꾸고 중복은 제거', () => {
  assert.deepEqual(parseFocus('오래된가을\n오래된 가을\n', { 오래된가을: '오래된 가을' }), ['오래된 가을']);
});

test('파일이 비었거나 없으면 빈 목록', () => {
  assert.deepEqual(parseFocus(''), []);
  assert.deepEqual(parseFocus(null), []);
});

test('음원 없는 곡만 골라냄', () => {
  const tracks = [{ song: '편지' }, { song: '편지' }, { song: '못잊어' }];
  assert.deepEqual(findMissing(['편지', '진심을 그대에게', '못잊어'], tracks), ['진심을 그대에게']);
});
