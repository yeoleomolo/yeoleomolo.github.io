import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFile } from './parse.mjs';

const D = '2026-11-11';
// [파일명, track, song, bars, parts, kind]
const CASES = [
  ['01.61111.발성.mp3', 1, '발성', null, null, null],
  ['02.61111.발성.mp3', 2, '발성', null, null, null],
  ['03.61111.편지(22-40)TB.mp3', 3, '편지', [22, 40], 'TB', null],
  ['04.61111.편지.해설.mp3', 4, '편지', null, null, '해설'],
  ['05.61111.편지.해설.B.mp3', 5, '편지', null, 'B', '해설'],
  ['06.61111.편지(22-41)SATB.mp3', 6, '편지', [22, 41], 'SATB', null],
  ['07.61111.편지(25-31)S.mp3', 7, '편지', [25, 31], 'S', null],
  ['08.61111.편지(25-41)SA.mp3', 8, '편지', [25, 41], 'SA', null],
  ['09.61111.편지(22-41)SATB.mp3', 9, '편지', [22, 41], 'SATB', null],
  ['10.61111.편지(25-28)B.mp3', 10, '편지', [25, 28], 'B', null],
  ['11.61111.편지(25-28)TB.mp3', 11, '편지', [25, 28], 'TB', null],
  ['12.61111.편지(22-43)SATB.mp3', 12, '편지', [22, 43], 'SATB', null],
  ['13.61111.편지(40-60)SATB.mp3', 13, '편지', [40, 60], 'SATB', null],
  ['14.61111.편지(48-58)B.mp3', 14, '편지', [48, 58], 'B', null],
  ['15.61111.편지(46-52).악상해설.mp3', 15, '편지', [46, 52], null, '악상해설'],
  ['16.61111.편지(48-58)ATB.mp3', 16, '편지', [48, 58], 'ATB', null],
  ['17.61111.편지(47-56)SATB.mp3', 17, '편지', [47, 56], 'SATB', null],
];

for (const [file, track, song, bars, parts, kind] of CASES) {
  test(file, () => {
    assert.deepEqual(parseFile(file), { track, date: D, song, bars, parts, kind });
  });
}

test('6자리 날짜(YYMMDD)', () => {
  assert.equal(parseFile('01.261111.발성.mp3').date, D);
});

test('영문 곡명 끝의 소문자는 성부로 잘리지 않음', () => {
  assert.equal(parseFile('01.61111.Amen(1-8)SATB.mp3').song, 'Amen');
  assert.equal(parseFile('01.61111.Cats.mp3').song, 'Cats');
});

test('별칭 적용', () => {
  const r = parseFile('01.61111.Blowin in the Wind.mp3', { 'Blowin in the Wind': '공식명' });
  assert.equal(r.song, '공식명');
});

test('파싱 실패는 null', () => {
  assert.equal(parseFile('메모.txt'), null);
  assert.equal(parseFile('녹음.mp3'), null);
});
