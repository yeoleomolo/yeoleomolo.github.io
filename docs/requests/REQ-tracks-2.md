# 변경 요청서 02: 수업음원 파일명 규칙 확장

- 선행: `docs/requests/REQ-tracks.md` (기존 요청서는 수정하지 않고 이 문서로 보완)
- 배경: 실제 드라이브 데이터로 `build-tracks.mjs`를 실행해 보니 아래 형식이 파싱에 실패했다.
- CLAUDE.md 규칙을 따른다(한국어 커밋, 기존 코드 임의 삭제 금지, 푸시 전 변경 요약).

---

## 1. 제외 폴더: `00.녹취원본`

- 편집 전 원본 mp3를 그대로 두는 폴더다. 파일명 규칙 대상이 아니며 검색 결과에도 필요 없다.
- 지금도 "6자리 숫자 폴더만 읽기" 규칙 때문에 건너뛰어지지만, 의도를 분명히 하기 위해 **명시적 제외 목록**을 둔다.
  - `data/tracks-config.json` 에 `"excludeFolders": ["00.녹취원본"]` 추가 (since 설정이 있다면 같은 파일에).
  - 콘솔 요약에 "제외 폴더: 00.녹취원본" 으로 따로 표시하고, `unparsed`에는 절대 넣지 않는다.

## 2. 곡의 마지막 마디 표시 `*`

- `(61-65*)` 는 65마디가 **곡의 마지막 마디**라는 뜻이다.
- 데이터: `bars: [61, 65]`, `barsEndIsFinal: true` (없으면 `false`)
- 화면: `61–65마디 (끝)` 으로 표시.

## 3. 에피소드 트랙 `Gagreel`

- 수업 중 재미있던 장면을 따로 편집한 트랙이다. 곡이 아니다.
- 파일명은 `25.61111.Gagreel.mp3` 를 표준으로 하되, 트랙번호·날짜가 빠진 `Gagreel.mp3` 도 받아들인다.
  - 날짜가 없으면 **날짜 폴더명(YYMMDD)으로 날짜를 채운다.**
  - 트랙번호가 없으면 `track: null`, 날짜별 보기에서 그날 목록 맨 끝에 둔다.
- 데이터: `song: "Gagreel"`, `category: "episode"` (일반 곡은 `"song"`, 발성은 `"warmup"`)
- 화면: 곡 칩 목록 맨 끝, "발성" 옆에 "🎬 Gagreel" 칩. 성부 필터와 무관하게 항상 표시(공통 트랙).
- 특별 곡명 목록은 코드에 하드코딩하지 말고 `data/tracks-config.json` 의 `"categories": {"발성": "warmup", "Gagreel": "episode"}` 로 둔다.

## 4. 소프라노 분할 (SS, S1, S2, 2ndS)

### 표기 규칙 (확정)

| 표기 | 의미 | 들어야 하는 사람 |
|---|---|---|
| `S` | 소프라노 (분할 없음) | 1st · 2nd 소프라노 모두 |
| `SS` | 1st·2nd 소프라노가 **나뉘어 함께** 부름 | 1st · 2nd 소프라노 모두 |
| `S1` | 1st 소프라노만 | 1st 소프라노 |
| `S2` | 2nd 소프라노만 (**신규 표준**) | 2nd 소프라노 |
| `2ndS` | `S2` 와 같음 (기존 파일 호환용 별칭) | 2nd 소프라노 |

- 앞으로 새 파일은 `S2` 로 쓰고, 이미 `2ndS` 로 된 파일은 이름을 바꾸지 않아도 된다(파서가 `S2`로 읽음).
- 성부 기호는 조합 가능: `S2A`, `SSA`, `SATB` 등.

### 데이터

원래 표기(`parts`)는 그대로 두고, 필터용 **`voices`** 배열을 추가한다. 성부가 없으면 `null`(공통 트랙).

| parts | voices | divisi |
|---|---|---|
| `SATB` | `["S1","S2","A","T","B"]` | false |
| `SS` | `["S1","S2"]` | true |
| `S2A` / `2ndSA` | `["S2","A"]` | false |
| `S1` | `["S1"]` | false |
| `TB` | `["T","B"]` | false |

### 화면

- 성부 선택: `전체 / S / S2 / A / T / B`
  - `S` 는 1st 소프라노(및 분할 없는 소프라노) — `voices`에 `S1` 포함 트랙을 보여 줌
  - `S2` 는 2nd 소프라노 — `voices`에 `S2` 포함 트랙을 보여 줌
  - 기존 localStorage 값 `S` 는 그대로 유효
- 성부 배지: `SS` → `S1·S2`, `2ndS`/`S2` → `S2`, 그 외는 원래 표기.

## 5. 파서

검증된 정규식 (대소문자 무시 `/i` 금지 — 유지):

```js
const PART = '(?:2ndS|S[12]|[SATB])+';
const RX = new RegExp(String.raw`^(?:(?<track>\d{1,3})\.)?(?:(?<date>\d{5,6})\.)?(?<song>[^.()]+?)(?:\((?<b1>\d+)-(?<b2>\d+)(?<fin>\*)?\))?(?<parts>${PART})?(?:\.(?<kind>[^.]+?))?(?:\.(?<kpart>${PART}))?\.mp3$`);
```

`voices` 변환 규칙: 토큰 `S`→S1,S2 / `S1`→S1 / `S2`·`2ndS`→S2 / `A`·`T`·`B`→그대로. 중복 제거. `SS`는 divisi=true.

## 6. 추가 테스트 (기존 테스트는 유지)

| 파일명 (폴더) | 기대값 |
|---|---|
| `21.61111.편지(61-65*)SATB.mp3` | bars [61,65], final true, voices S1,S2,A,T,B |
| `22.61111.편지(61-65*)SS.mp3` | final true, voices S1,S2, divisi true |
| `23.61111.편지(10-20)2ndS.mp3` | parts 2ndS, voices S2 |
| `24.61111.편지(10-20)S2A.mp3` | voices S2,A |
| `27.61111.편지.해설.2ndS.mp3` | kind 해설, voices S2 |
| `25.61111.Gagreel.mp3` | song Gagreel, category episode, voices null |
| `Gagreel.mp3` (폴더 261111) | track null, date 2026-11-11 (폴더에서), category episode |
| `29.61111.Recuerdame(3-9)S.mp3` | voices S1,S2 (S는 소프라노 전체) |
| `01.61111.발성.mp3` | category warmup |
| `00.녹취원본/아무파일.mp3` | 수집 대상 아님 (unparsed에도 없음) |

## 7. 완료 기준

- [ ] 실제 드라이브로 `node --env-file=.env scripts/build-tracks.mjs` 실행 시 unparsed 0건 (남으면 목록 보고)
- [ ] `tracks.html` 에서 `S2` 선택 → `S`, `SS`, `S2`, `2ndS`, 공통 트랙만 표시 / `S` 선택 → `S2` 전용 트랙은 숨김
- [ ] `61–65마디 (끝)` 표시, Gagreel 칩 표시
- [ ] CLAUDE.md의 "수업음원 파일명 규칙" 섹션에 `*`, Gagreel, SS/S1/S2/2ndS 규칙 반영
- [ ] 커밋 메시지 예: `기능: 수업음원 파일명 규칙 확장(마지막 마디·에피소드·소프라노 분할)`