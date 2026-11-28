// 수업음원 파일명 파서
// 형식: 트랙번호.날짜(YMMDD).곡명[(시작마디-끝마디)][성부][.종류][.성부].mp3
// 주의: 대소문자 무시(/i)를 쓰면 영문 곡명 끝의 s·a·t·b가 성부로 잘못 잘린다.
export const RX = /^(?<track>\d+)\.(?<date>\d{5,6})\.(?<song>[^.()]+?)(?:\((?<b1>\d+)-(?<b2>\d+)\))?(?<parts>[SATB]+)?(?:\.(?<kind>[^.]+?))?(?:\.(?<kpart>[SATB]+))?\.mp3$/;

// 5자리(YMMDD)는 2020년대, 6자리(YYMMDD)는 20YY로 해석한다.
export function parseDate(raw) {
  const s = raw.length === 5 ? '202' + raw : '20' + raw;
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
}

// 파싱 실패 시 null 반환
export function parseFile(name, aliases = {}) {
  const m = RX.exec(name);
  if (!m) return null;
  const g = m.groups;
  const parts = (g.parts || '') + (g.kpart || '');
  const song = g.song.trim();
  return {
    track: Number(g.track),
    date: parseDate(g.date),
    song: aliases[song] ?? song,
    bars: g.b1 ? [Number(g.b1), Number(g.b2)] : null,
    parts: parts || null,
    kind: g.kind ?? null,
  };
}
