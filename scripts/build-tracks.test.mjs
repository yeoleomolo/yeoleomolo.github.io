import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTracks } from './build-tracks.mjs';

const source = {
  listFolders: async () => [{ id: 'f2', name: '261111' }, { id: 'f1', name: '261104' }, { id: 'x', name: '기타자료' }, { id: 'raw', name: '00.녹취원본' }],
  listMp3s: async (id) => ({
    f1: [{ id: 'a', name: '01.61104.발성.mp3' }],
    f2: [
      { id: 'c', name: '03.61111.편지(22-40)TB.mp3' },
      { id: 'b', name: '01.61111.발성.mp3' },
      { id: 'd', name: '녹음.mp3' },
      { id: 'e', name: '02.61110.발성.mp3' },
      { id: 'g', name: 'Gagreel.mp3' },
    ],
    raw: [{ id: 'z', name: '아무파일.mp3' }],
  }[id]),
};

test('정렬·파싱 실패·날짜 경고·비날짜 폴더 제외', async () => {
  const r = await buildTracks(source, { categories: { Gagreel: 'episode' }, excludeFolders: ['00.녹취원본'] }, new Date('2026-11-27T06:00:00Z'));
  assert.deepEqual(r.tracks.map((t) => t.id), ['a', 'e', 'b', 'c', 'g']); // Gagreel(트랙번호 없음)은 그날 맨 끝
  assert.deepEqual(r.unparsed, [{ file: '녹음.mp3', folder: '261111' }]);
  assert.equal(r.warnings.length, 1);
  assert.equal(r.tracks[3].url, 'https://drive.google.com/file/d/c/view');
  assert.equal(r.generatedAt, '2026-11-27T06:00:00.000Z');
});

test('제외 폴더는 수집·unparsed 모두에서 빠지고 따로 집계', async () => {
  const r = await buildTracks(source, { excludeFolders: ['00.녹취원본'] });
  assert.ok(!r.tracks.some((t) => t.id === 'z'));
  assert.ok(!r.unparsed.some((u) => u.folder === '00.녹취원본'));
  assert.deepEqual(r.folderStats.excluded, ['00.녹취원본']);
  assert.deepEqual(r.folderStats.skipped, ['기타자료']);
});

test('Gagreel.mp3는 폴더명에서 날짜를 채움 (경고 없음)', async () => {
  const r = await buildTracks(source, { categories: { Gagreel: 'episode' } });
  const g = r.tracks.find((t) => t.id === 'g');
  assert.deepEqual([g.date, g.track, g.category], ['2026-11-11', null, 'episode']);
  assert.equal(r.warnings.length, 1); // 61110 날짜 불일치 1건만
});

test('ignoreFiles: unparsed·tracks에 넣지 않고 ignored로만 집계', async () => {
  const r = await buildTracks(source, { ignoreFiles: ['녹음.mp3'], categories: { Gagreel: 'episode' } });
  assert.deepEqual(r.unparsed, []);
  assert.deepEqual(r.ignored, ['261111/녹음.mp3']);
});

test('완창 여부가 tracks에 full로 들어감', async () => {
  const src = {
    listFolders: async () => [{ id: 'f', name: '261111' }],
    listMp3s: async () => [
      { id: 'a', name: '10.61111.편지(F)SATB.mp3' },
      { id: 'b', name: '11.61111.편지(1-65*)SATB.mp3' },
      { id: 'c', name: '12.61111.편지(22-40)TB.mp3' },
    ],
  };
  const r = await buildTracks(src);
  assert.deepEqual(r.tracks.map((t) => [t.id, t.full]), [['a', true], ['b', true], ['c', false]]);
});
