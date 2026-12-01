// 수업음원 파일명 파서
// 형식: [트랙번호.][날짜(YMMDD).]곡명[(시작마디-끝마디[*]) 또는 (F)=완창][성부][.종류[.종류...]][.성부].mp3
// 주의: 대소문자 무시(/i)를 쓰면 영문 곡명 끝의 s·a·t·b가 성부로 잘못 잘린다.
const PART = '(?:2ndS|S[12]|[SATB])+';
export const RX = new RegExp(
  String.raw`^(?:(?<track>\d{1,3})\.)?(?:(?<date>\d{5,6})\.)?(?<song>[^.()]+?)` +
  String.raw`(?:\((?:(?<full>F)|(?<b1>\d+)-(?<b2>\d+)(?<fin>\*)?)\))?(?<parts>${PART})?` +
  String.raw`(?:\.(?<kind>[^.]+?(?:\.[^.]+?)*?))?(?:\.(?<kpart>${PART}))?\.mp3$`
);

// 5자리(YMMDD)는 2020년대, 6자리(YYMMDD)는 20YY로 해석한다.
export function parseDate(raw) {
  const s = raw.length === 5 ? '202' + raw : '20' + raw;
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
}

// 날짜 폴더명(YYMMDD) → YYYY-MM-DD
export function folderToDate(name) {
  return /^\d{6}$/.test(name) ? `20${name.slice(0, 2)}-${name.slice(2, 4)}-${name.slice(4, 6)}` : null;
}

// 성부 표기 → 필터용 voices. S는 소프라노 전체(S1·S2), 2ndS는 S2의 별칭.
export function toVoices(parts) {
  if (!parts) return { voices: null, divisi: false };
  const tokens = parts.match(/2ndS|S[12]|[SATB]/g) ?? [];
  const set = new Set();
  for (const t of tokens) {
    if (t === 'S') { set.add('S1'); set.add('S2'); }
    else if (t === 'S1') set.add('S1');
    else if (t === 'S2' || t === '2ndS') set.add('S2');
    else set.add(t);
  }
  const order = ['S1', 'S2', 'A', 'T', 'B'];
  // 'S'가 연달아 두 번(SS)이면 1st·2nd가 나뉘어 함께 부르는 divisi
  return { voices: order.filter((v) => set.has(v)), divisi: /SS/.test(parts.replace(/2ndS/g, 'x')) };
}

// 파싱 실패 시 null 반환
// opts: { aliases, categories, folderDate } — folderDate는 파일명에 날짜가 없을 때 채운다.
export function parseFile(name, { aliases = {}, categories = {}, folderDate = null } = {}) {
  // 맥에서 올린 파일명은 한글이 분해형(NFD)일 수 있다. 별칭·곡명과 비교되도록 조합형(NFC)으로 통일한다.
  aliases = Object.fromEntries(Object.entries(aliases).map(([k, v]) => [k.normalize('NFC'), v.normalize('NFC')]));
  categories = Object.fromEntries(Object.entries(categories).map(([k, v]) => [k.normalize('NFC'), v]));
  // 곡명 뒤의 말줄임(..)과 마디 앞의 점은 정리한다. 예: 희망을만드는..(47-50) → 희망을만드는(47-50)
  const norm = name.normalize('NFC').replace(/\.{2,}/g, '.').replace(/\.(?=\()/g, '');
  const m = RX.exec(norm);
  if (!m) return null;
  const g = m.groups;
  const date = g.date ? parseDate(g.date) : folderDate;
  if (!date) return null;
  const parts = (g.parts || '') + (g.kpart || '');
  const song = aliases[g.song.trim()] ?? g.song.trim();
  // 트랙번호와 날짜가 모두 없는 파일명은 특별 곡명(categories에 등록, 예: Gagreel)만 받는다.
  // 그렇지 않으면 '녹음.mp3' 같은 임의 파일이 곡으로 섞여 들어온다.
  if (!g.track && !g.date && !(song in categories)) return null;
  const { voices, divisi } = toVoices(parts);
  return {
    track: g.track ? Number(g.track) : null,
    date,
    dateFromFolder: !g.date,
    song,
    category: categories[song] ?? 'song',
    bars: g.b1 ? [Number(g.b1), Number(g.b2)] : null,
    barsEndIsFinal: Boolean(g.fin),
    // 완창: (F) 표기, 또는 1마디부터 곡의 마지막 마디까지(1-N*). 단 종류(해설·악상해설 등)가 붙은 트랙은 제외한다.
    // (종류가 '완창'인 파일은 완창 표시이므로 허용)
    full: (Boolean(g.full) || (g.b1 !== undefined && Number(g.b1) === 1 && Boolean(g.fin))) && (!g.kind || g.kind === '완창'),
    parts: parts || null,
    voices,
    divisi,
    kind: g.kind ?? null,
  };
}
