import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTracks } from './build-tracks.mjs';

const source = {
  listFolders: async () => [{ id: 'f2', name: '261111' }, { id: 'f1', name: '261104' }, { id: 'x', name: '기타자료' }],
  listMp3s: async (id) => ({
    f1: [{ id: 'a', name: '01.61104.발성.mp3' }],
    f2: [
      { id: 'c', name: '03.61111.편지(22-40)TB.mp3' },
      { id: 'b', name: '01.61111.발성.mp3' },
      { id: 'd', name: '녹음.mp3' },
      { id: 'e', name: '02.61110.발성.mp3' },
    ],
  }[id]),
};

test('정렬·파싱 실패·날짜 경고·비날짜 폴더 제외', async () => {
  const r = await buildTracks(source, {}, new Date('2026-11-27T06:00:00Z'));
  assert.deepEqual(r.tracks.map((t) => t.id), ['a', 'e', 'b', 'c']);
  assert.deepEqual(r.unparsed, [{ file: '녹음.mp3', folder: '261111' }]);
  assert.equal(r.warnings.length, 1);
  assert.equal(r.tracks[3].url, 'https://drive.google.com/file/d/c/view');
  assert.equal(r.generatedAt, '2026-11-27T06:00:00.000Z');
});
