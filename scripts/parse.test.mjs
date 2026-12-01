import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFile } from './parse.mjs';

// 기존 케이스는 원래 6개 필드만 비교한다 (새 필드는 아래 추가 테스트에서 검증)
const base = (r) => r && { track: r.track, date: r.date, song: r.song, bars: r.bars, parts: r.parts, kind: r.kind };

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
    assert.deepEqual(base(parseFile(file)), { track, date: D, song, bars, parts, kind });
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
  const r = parseFile('01.61111.Blowin in the Wind.mp3', { aliases: { 'Blowin in the Wind': '공식명' } });
  assert.equal(r.song, '공식명');
});

test('파싱 실패는 null', () => {
  assert.equal(parseFile('메모.txt'), null);
  assert.equal(parseFile('녹음.mp3'), null);
});

// ---- 요청서 02: 파일명 규칙 확장 ----
const CAT = { 발성: 'warmup', Gagreel: 'episode' };
const P = (name, folderDate) => parseFile(name, { categories: CAT, folderDate });

test('마지막 마디 표시 *: SATB', () => {
  const r = P('21.61111.편지(61-65*)SATB.mp3');
  assert.deepEqual([r.bars, r.barsEndIsFinal, r.voices], [[61, 65], true, ['S1', 'S2', 'A', 'T', 'B']]);
});

test('* 없으면 barsEndIsFinal=false', () => {
  assert.equal(P('03.61111.편지(22-40)TB.mp3').barsEndIsFinal, false);
});

test('SS는 divisi', () => {
  const r = P('22.61111.편지(61-65*)SS.mp3');
  assert.deepEqual([r.barsEndIsFinal, r.voices, r.divisi], [true, ['S1', 'S2'], true]);
});

test('2ndS는 S2와 같음 (parts 원본은 유지)', () => {
  const r = P('23.61111.편지(10-20)2ndS.mp3');
  assert.deepEqual([r.parts, r.voices, r.divisi], ['2ndS', ['S2'], false]);
});

test('S2A', () => assert.deepEqual(P('24.61111.편지(10-20)S2A.mp3').voices, ['S2', 'A']));

test('종류 뒤 성부: 해설.2ndS', () => {
  const r = P('27.61111.편지.해설.2ndS.mp3');
  assert.deepEqual([r.kind, r.voices], ['해설', ['S2']]);
});

test('S는 소프라노 전체(S1·S2)', () => assert.deepEqual(P('29.61111.Recuerdame(3-9)S.mp3').voices, ['S1', 'S2']));

test('S1은 1st만, SATB divisi 아님', () => {
  assert.deepEqual(P('01.61111.편지(1-2)S1.mp3').voices, ['S1']);
  assert.equal(P('01.61111.편지(1-2)SATB.mp3').divisi, false);
});

test('Gagreel 표준 파일명', () => {
  const r = P('25.61111.Gagreel.mp3');
  assert.deepEqual([r.song, r.category, r.voices, r.track], ['Gagreel', 'episode', null, 25]);
});

test('Gagreel.mp3: 날짜는 폴더에서, 트랙번호 null', () => {
  const r = P('Gagreel.mp3', '2026-11-11');
  assert.deepEqual([r.track, r.date, r.category, r.dateFromFolder], [null, '2026-11-11', 'episode', true]);
});

test('날짜도 폴더도 없으면 실패', () => assert.equal(P('Gagreel.mp3'), null));

test('발성은 warmup, 일반 곡은 song', () => {
  assert.equal(P('01.61111.발성.mp3').category, 'warmup');
  assert.equal(P('03.61111.편지(22-40)TB.mp3').category, 'song');
});

// 실제 드라이브에서 확인된 형식
test('종류 다단계: .dim처리.해설', () => {
  const r = P('45.61111.못잊어(51-52).dim처리.해설.mp3');
  assert.deepEqual([r.song, r.bars, r.kind], ['못잊어', [51, 52], 'dim처리.해설']);
});

test('종류 다단계: .악상.해설, .Solo.분다', () => {
  assert.equal(P('27.61111.오래된가을(73-97).악상.해설.mp3').kind, '악상.해설');
  assert.equal(P('21.61104.오래된가을(01-16).Solo.분다.mp3').kind, 'Solo.분다');
});

test('곡명 뒤 점 + 마디: 편지.(16-46).호흡.체크포인트', () => {
  const r = P('49.61021.편지.(16-46).호흡.체크포인트.mp3');
  assert.deepEqual([r.song, r.bars, r.kind], ['편지', [16, 46], '호흡.체크포인트']);
});

test('말줄임 곡명: 희망을만드는..', () => {
  const a = P('41.61021.희망을만드는..(47-50)SATB.mp3');
  assert.deepEqual([a.song, a.bars, a.parts], ['희망을만드는', [47, 50], 'SATB']);
  const b = P('39.61021.희망을만드는..FULL.mp3');
  assert.deepEqual([b.song, b.kind], ['희망을만드는', 'FULL']);
  const c = P('37.61021.희망을만드는..(01-03)S.체크포인트.mp3');
  assert.deepEqual([c.song, c.parts, c.kind], ['희망을만드는', 'S', '체크포인트']);
});

test('번호·날짜 없는 일반 파일명은 실패 (특별 곡명만 허용)', () => {
  assert.equal(P('녹음.mp3', '2026-11-11'), null);
  assert.equal(P('편지.mp3', '2026-11-11'), null);
});

// ---- 완창 ----
test('(F)는 완창: 마디 없음, 성부 유지', () => {
  const r = P('10.61111.편지(F)SATB.mp3');
  assert.deepEqual([r.full, r.bars, r.barsEndIsFinal, r.parts, r.voices, r.song], [true, null, false, 'SATB', ['S1', 'S2', 'A', 'T', 'B'], '편지']);
});

test('(1-N*)도 완창 (01처럼 0 패딩 포함)', () => {
  const a = P('11.61111.편지(1-65*)SATB.mp3');
  assert.deepEqual([a.full, a.bars, a.barsEndIsFinal], [true, [1, 65], true]);
  assert.equal(P('12.61111.편지(01-65*)SA.mp3').full, true);
});

test('1마디에서 시작하지 않거나 *가 없으면 완창 아님', () => {
  assert.equal(P('13.61111.편지(2-65*)SATB.mp3').full, false);
  assert.equal(P('14.61111.편지(01-81)SATB.mp3').full, false);
  assert.equal(P('03.61111.편지(22-40)TB.mp3').full, false);
  assert.equal(P('01.61111.발성.mp3').full, false);
});

test('(F) 뒤 종류·성부도 인식 (종류가 있으면 완창은 아님)', () => {
  const r = P('15.61111.편지(F).해설.B.mp3');
  assert.deepEqual([r.full, r.kind, r.voices], [false, '해설', ['B']]);
  assert.equal(P('16.61111.편지(F).mp3').parts, null);
});

test('종류가 붙은 트랙은 완창에서 제외 (해설·악상해설·발성 등)', () => {
  assert.equal(P('18.60318.언제까지나(01-38*)SATB.해설.mp3', '2026-03-18').full, false);
  assert.equal(P('19.60318.언제까지나(01-38*)SATB.악상해설.mp3', '2026-03-18').full, false);
  assert.equal(P('20.60318.편지(F).해설.mp3').full, false);
  assert.equal(P('21.60318.편지(F).해설.B.mp3').full, false);
});

test('종류 없는 (1-N*)·(F)는 계속 완창, 종류 "완창" 표기도 허용', () => {
  assert.equal(P('18.60318.언제까지나(01-38*)SATB.mp3', '2026-03-18').full, true);
  assert.equal(P('22.60211.군청(01-98*)SATB.완창.mp3').full, true);
});

test('분해형(NFD) 한글 파일명도 조합형(NFC) 곡명·별칭과 맞음', () => {
  const nfd = '03.61111.오래된가을(22-40)TB.mp3'.normalize('NFD');
  const r = parseFile(nfd, { aliases: { 오래된가을: '오래된 가을' } });
  assert.equal(r.song, '오래된 가을');
  assert.equal(r.song, r.song.normalize('NFC'));
  assert.equal(parseFile('01.61111.발성.mp3'.normalize('NFD'), { categories: { 발성: 'warmup' } }).category, 'warmup');
});
