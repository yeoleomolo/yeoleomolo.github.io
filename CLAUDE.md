# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 개요

여러모로 합창단(Yeoleomolo Chorus)의 정적 GitHub Pages 사이트로, https://yeoleomolo.github.io 에서 서비스된다. 사이트 자체는 빌드 시스템·패키지 매니저·린터 없이 HTML/CSS/JS를 직접 수정하고, 브라우저로 파일을 열거나 `python3 -m http.server`로 미리 본다. `main`에 푸시하면 배포된다. 단, 수업음원 목록(`data/tracks.json`)만은 Node 스크립트와 GitHub Actions로 자동 생성하며, 이 부분에는 테스트가 있다(`node --test 'scripts/*.test.mjs'`).

## 구조

대부분의 페이지는 공통 레이아웃이나 템플릿 없이 인라인 `<style>`(과 인라인 스크립트)을 가진 **독립형 HTML 파일**이다. CSS를 고쳐도 다른 페이지에 반영되지 않는다.

- `index.html` — 현재 임시 랜딩 페이지("Loading.. / under destruction"). `assets/icon/*.png` 아이콘이 떠다니며, CSS/JS는 인라인이다.
- `telgrm/notice.html` — 제3회 정기공연(2027-02-24) 안내 페이지. 텔레그램/카카오톡 링크 미리보기를 위한 OG/Twitter 메타 태그와 `og-notice.png`가 있다(`noindex`). 메타 태그의 절대 URL이 `yeoleomolo.github.io/telgrm/...`을 가리키므로 파일 이름을 바꾸면 함께 수정해야 한다. 최근 커밋은 대부분 이 페이지의 연습 자료 링크/문구 수정이다.
- `telgrm/tracks.html` — 수업음원 곡별 탐색 페이지. `../data/tracks.json`을 `fetch`로 읽으므로 파일을 직접 열면(`file://`) 동작하지 않고, 미리보기는 `python3 -m http.server`로만 가능하다. 곡·성부·날짜·마디별로 보여 주며, 상태는 URL 해시(`#song=편지&part=B&date=...&bar=25`)로 공유한다. `notice.html`의 "수업음원" 카드와 날짜별 "이날 음원" 링크가 이 페이지로 연결된다.
- `data/tracks.json` — **자동 생성 파일, 직접 수정 금지.** 구글드라이브 날짜 폴더의 mp3 목록(파일 메타데이터만, mp3 자체는 저장소에 두지 않는다). `data/song-aliases.json`은 파일명 곡명을 공식 곡명으로 맞추는 별칭표(직접 수정 가능).
- `data/notes.json`, `data/notes/<YYYY-MM-DD>.txt` — **자동 생성 파일, 직접 수정 금지.** 드라이브 연습 해설(수업요약)에서 만든다. 아래 "연습 해설" 섹션 참고.
- `data/focus-songs.txt` — 집중노래 목록(운영진이 직접 수정하는 파일). 형식과 수정 방법은 아래 "집중노래 목록" 섹션 참고.
- `data/yearend.json` — 공지 페이지 "2026년을 보내며" 메시지 입력 설정(`enabled`, `endpoint`=Apps Script 웹앱 주소, `until`=KST 마감일). `enabled`가 false이거나 endpoint가 비었거나 마감일이 지나면 섹션이 숨는다. **행사 종료 후 `enabled`를 false로 바꾼다.**
- `scripts/` — `parse.mjs`(파일명 파서), `build-tracks.mjs`(Drive 수집), `build-notes.mjs`·`notes-parse.mjs`(연습 해설 수집·파싱), `check-focus.mjs`(집중노래 검증, 경고만), `*.test.mjs`(`node --test 'scripts/*.test.mjs'`). 외부 의존성 없이 Node 24의 `fetch`만 쓴다. 게시판용으로 `board-parse.mjs`(파일명·제목·태그 파싱), `build-board.mjs`(공지·노트 수집), `board.test.mjs`가 있다.
- `.github/workflows/tracks.yml` — 매일 KST 06:00와 수동 실행으로 `build-tracks.mjs`와 `build-notes.mjs`를 돌려 음원 목록이나 해설이 바뀌었을 때만 `github-actions[bot]`으로 커밋·푸시한다. 필요한 설정: Variable `DRIVE_ROOT_FOLDER_ID`, Secret `GOOGLE_API_KEY`(또는 `GDRIVE_SA_JSON`). 게시판 수집(`build-board.mjs`) 단계가 추가되어 있고 Variable `DRIVE_NOTICE_FOLDER_ID`(공지 폴더 ID), `DRIVE_NOTE_FOLDER_ID`(노트 폴더 ID)가 필요하다. 이 단계는 `continue-on-error`라 실패해도 음원 갱신은 계속된다.
- `2026/416/index.html` — 2026-04-16 공연 안내 페이지(og:image용 `cover.jpg`를 상대 경로로 참조).
- `2025/invite.01.html` — 2025년 초대장 페이지(이미지는 `assets/img/`).
- `book/TheGobalForest/` — 책 관련 독립 페이지들(디렉터리 이름의 철자에 주의).
- `intro.html`, `css/styles.css`, `css/Defaults.css`, `js/scripts.js` — Start Bootstrap "Stylish Portfolio" 테마의 잔재. `scripts.js`는 현재 `index.html`에 없는 Bootstrap 마크업(`.menu-toggle`, `#sidebar-wrapper`)을 전제로 한다.
- `test.html`, `test2.html`, `index.test.0812.html` — 실험/초안 파일. `index.test.0812.html`은 gitignore 대상이다.

## 규칙

- 콘텐츠는 한국어(`lang="ko"`)이며, 폰트는 Google Fonts 또는 시스템 한글 폰트 스택을 사용한다.
- 공용 이미지는 `assets/img`, `assets/icon`에 두고, 페이지 전용 이미지는 해당 페이지 옆에 둔다.

## 테스트 환경 (`telgrm/test/`)

- `telgrm/test/` = **테스트 환경**이다. 새 기능(공통 메뉴, 공지사항·연습노트 게시판, 회비현황 로그인)을 여기서 먼저 검증한다. **정식 전환은 별도 전환 커밋**으로 한다(기존 `telgrm/notice.html` 등을 교체·연결하는 작업을 이 커밋에서 하지 않는다).
- 테스트 페이지는 `noindex`이고 상단에 "🧪 테스트 페이지 — 단원 공지는 여기" 띠(기존 `notice.html` 링크)가 있다. 기존 페이지에서 테스트 페이지로 링크하지 않는다.
- 테스트 환경 작업 중에는 기존 `telgrm/notice.html`, `telgrm/tracks.html`, 기존 data 파일(`tracks.json`, `notes.json`, `schedule.json` 등)을 수정하지 않는다. 테스트 연습노트의 "🎧 음원" 탭은 `../tracks.html`로 링크만 건다.
- 페이지: `notice.html`(공지사항. "📌 고정 공지" 카드는 자리만 있고 정식 전환 때 기존 내용을 채운다), `notes.html`(연습노트), `dues.html`(회비현황, 로그인). 데이터 경로는 `telgrm/test/` 기준 `../../data/`이다.
- **공통 파일(페이지별 독립 스타일 원칙의 예외)**: `assets/site-nav.js`·`site-nav.css`(상단 공통 메뉴. `<script src="assets/site-nav.js" data-current="notice|notes|dues">`로 현재 탭 지정)와 `assets/board.js`·`board.css`(게시판 목록·검색·상세). 그 밖의 스타일은 페이지별 인라인이다.

### 게시판 (공지·연습노트)

- 원본은 구글드라이브 `02.Site/공지`, `02.Site/노트` 한 곳이다. `02.Site` 자체는 비공개(API 키로 조회 불가)이며 **계속 비공개로 둔다.** `build-board.mjs`는 폴더 이름을 찾지 않고 Variable `DRIVE_NOTICE_FOLDER_ID`, `DRIVE_NOTE_FOLDER_ID`로 받은 두 폴더의 파일만 읽는다(두 폴더만 링크 공유). `02.Site`와 나머지 항목(`단원명부`, `회비/` 등)은 **조회하지 않는다.** 파일명 비교는 유니코드 NFC로 정규화한다(macOS에서 만든 한글 이름 대비).
- 파일명은 `YYMMDD_이름.txt` 또는 `.md`여야 하며 날짜는 앞 6자리다. 규칙에 안 맞는 파일(예: `…txt의 사본`)은 건너뛰고 Job summary에 경고한다. 같은 날짜에 여러 개면 모두 게시한다.
- 제목은 첫 번째 비어 있지 않고 해시태그만이 아닌 줄(앞 이모지 제거), 해시태그는 `tags`다. 텔레그램 MarkdownV2 이스케이프는 제거한다.
- `data/notices.json`, `data/board-notes.json` — **자동 생성 파일, 직접 수정 금지.** `[{id, date, title, tags, body, sourceUrl}]` 최신순이며 노트는 구조 파싱 결과 `note`가 더해진다. 내용이 같으면 쓰지 않는다.
- **공지·노트 원본에 단원 개인 이름·연락처·개인 지적을 쓰지 않는다.** 전문이 공개 사이트와 저장소, git 이력에 남는다.
- 정식 전환 때 연습노트 원본 위치를 `11.날짜별수업/*/00.연습해설`·`01.연습해설요약`에서 `02.Site/노트`로 옮기고 옛 수집을 정리한다(아직 하지 않음).

### 회비현황 로그인 (`dues.html`)

- 구조: 텔레그램 OIDC **Authorization Code + PKCE**(같은 창 이동, 팝업 없음). 버튼 → `https://oauth.telegram.org/auth`(`response_type=code`, `scope=openid profile phone`, `code_challenge_method=S256`)로 이동 → `dues.html?code=…&state=…`로 돌아옴 → `code`·`code_verifier`·`redirect_uri`를 Apps Script 웹앱(단원명부 시트에 연결)에 보내 **서버가 Client Secret으로 토큰 교환·검증** → 단원명부와 연결. 흐름은 `tg_code`(`linked` / `need_link`→`link`) → 재방문 `me`이며, 모든 POST는 `Content-Type: text/plain;charset=utf-8`이다. 휴대폰(특히 텔레그램 앱 안 브라우저)은 팝업을 열 수 없어 모든 기기에서 이 방식을 쓴다.
- `data/auth.json`(`enabled`, `endpoint`=웹앱 주소, `clientId`=텔레그램 Client ID)은 둘 다 공개값이라 저장소에 둔다. endpoint나 clientId가 비면 "로그인 준비 중"만 보인다.
- **비밀값(봇 토큰, Client Secret, 세션 서명 비밀값)은 저장소에 두지 않는다.** Apps Script 프로젝트의 스크립트 속성에만 보관한다. `Code.gs`도 저장소에 없다.
- 이름·전화번호는 Apps Script 응답으로만 오가며 화면·저장소·localStorage에 두지 않는다(화면 표시는 응답의 `member`의 별칭·성부만). 브라우저에서 디코딩한 `result.user`는 쓰지 않는다. 세션은 localStorage `yeoleomolo.session`에 문자열만 저장한다.
- PKCE 상태(`verifier`, `state`, `at`)는 sessionStorage `yeoleomolo.oauth`에 둔다. 돌아오면 성공·실패와 무관하게 **즉시** `history.replaceState`로 주소의 `code`·`state`·`error`를 지우고 sessionStorage 항목을 삭제한다. state 불일치·저장값 없음·10분 경과는 "로그인을 다시 시도해 주세요", `error` 파라미터는 "로그인이 취소되었습니다".
- **팝업 방식은 서버만 지원, 페이지에서는 제거**: Apps Script의 `nonce`·`tg_login` 액션은 서버에 남아 있지만 `dues.html`에서는 팝업 로그인 코드와 `telegram-login.js`를 지웠다(이력 커밋 `949f69c` 참고).
- **BotFather Redirect URIs**: `redirect_uri`는 `location.origin + location.pathname`(쿼리·해시 없음)이며 BotFather에 등록된 값과 **정확히 일치**해야 한다. 현재 등록: `https://yeoleomolo.github.io/telgrm/test/dues.html`. **정식 전환으로 경로가 바뀌면 `https://yeoleomolo.github.io/telgrm/dues.html`을 반드시 추가 등록한다**(미등록이면 로그인이 실패한다).
- **Apps Script 스크립트 속성**: `CLIENT_ID`, `CLIENT_SECRET`, `SESSION_SECRET`(그 밖의 봇 토큰 등 비밀값도 여기에만).
- scope에 `write`를 넣지 않는다.
- 로그인 이후 회비 표시는 아직 구현되지 않았다("회비 현황은 준비 중").

## 연습 해설 (수업요약)

- 원본: 루트(`11.날짜별연습`) 바로 아래 `01.연습해설요약/` 폴더(`data/tracks-config.json`의 `notesFolder`)에 있는 `.txt` 또는 `.md` 파일(예: `261216_여러모로_수업요약_단원배포용.txt`). 날짜는 파일명 앞 6자리이며, 읽지 못하면 그 파일은 건너뛰고 경고한다. 같은 날짜에 여러 개면 최신 수정본만 쓰고 경고한다.
- **해설 원본에 단원 개인 이름·연락처·개인 지적을 쓰지 않는다.** 알림사항을 포함한 전문이 공개 사이트와 저장소에 게시되고 git 이력에도 남는다.
- 템플릿 구역 제목(줄 앞 이모지는 무시): `연습 개요`, `연습곡`, `오늘의 키워드`, `연습 요약`, `알림사항`, `연습 한줄 요약`. 구역은 `━━━` 줄로 나눈다.
- `연습 요약`은 빈 줄로 나눈 곡 블록이며 첫 줄이 곡 제목(끝의 `( … )`는 꼬리표), 나머지 한 줄이 한 항목이다. 곡명은 `song-aliases.json`으로 맞추고, 못 맞추면 `notes.json`의 `unparsed`에 남는다(빌드는 성공).
- 항목의 `N~M마디`는 "마디 듣기" 버튼이 된다. 성부(소프라노·알토·테너·베이스·남성·여성)는 **문장 첫머리**(마디 표기 뒤 포함)에 있을 때만 인식하고, 나머지는 전체 항목으로 표시한다.
- 화면: `tracks.html`의 곡별 해설·날짜별 리뷰 카드, `notice.html`의 최신 리뷰 카드.

## 수업음원 파일명 규칙

`트랙번호.날짜(YMMDD).곡명[(시작마디-끝마디)][성부][.종류][.성부].mp3` — 예: `03.61111.편지(22-40)TB.mp3`

- 날짜는 연도 끝 1자리 + MMDD(`61111` → 2026-11-11), 6자리(YYMMDD)도 허용한다.
- 성부는 `S` `A` `T` `B` 조합이며 없으면 공통 트랙이다. 곡명에는 `.` `(` `)`를 쓰지 않는다.
- `(F)`는 완창(곡 전체를 처음부터 끝까지 부른 트랙)이며 마디 대신 쓴다(예: `10.61111.편지(F)SATB.mp3`). `(1-N*)`처럼 1마디부터 마지막 마디(`*`)까지인 표기도 완창으로 본다(`full: true`). 종류(`.해설`, `.악상해설` 등)가 붙은 트랙은 완창에서 제외한다(종류가 `.완창`인 파일만 예외). 화면의 "완창" 보기(`#view=full`)는 곡별로 최신 완창을 먼저 보여 준다.
- 마디 끝의 `*`(`(61-65*)`)는 그 마디가 곡의 마지막 마디라는 뜻이다(`barsEndIsFinal`). 화면에는 `61–65마디 (끝)`으로 표시한다.
- 종류는 `.`으로 여러 단계 이을 수 있다(`.악상.해설`). 곡명 뒤의 `..`나 마디 앞의 `.`은 무시한다.
- `Gagreel`(수업 중 장면 편집 트랙)은 에피소드 트랙이다. `Gagreel.mp3`처럼 번호·날짜가 없어도 받으며, 날짜는 폴더명에서 채운다. 번호·날짜가 모두 없는 일반 파일명은 `unparsed`로 남긴다.
- 소프라노 분할: `S`(분할 없음, 1st·2nd 모두), `SS`(나뉘어 함께, 둘 다), `S1`(1st만), `S2`(2nd만, 신규 표준), `2ndS`(`S2`의 기존 별칭). 조합 가능(`S2A`, `SATB`). 필터용 `voices` 배열로 변환되며, 성부가 없으면 `null`(공통 트랙)이다.
- `data/tracks-config.json`: `excludeFolders`(수집 제외 폴더, 예: `00.녹취원본`)와 `categories`(특별 곡명 → `warmup`/`episode`)를 둔다. 곡명을 코드에 하드코딩하지 않는다.
- 정규식에 대소문자 무시(`/i`)를 쓰지 않는다(영문 곡명 끝 소문자가 성부로 잘린다). 자세한 사양은 `docs/requests/REQ-tracks.md`.

## 집중노래 목록 (`data/focus-songs.txt`)

`tracks.html` 곡별 보기의 "⭐ 집중노래" 영역에 표시할 곡을 정하는 텍스트 파일이다. 개발 지식 없이 고칠 수 있다.

```text
# '#'으로 시작하는 줄과 빈 줄은 무시
편지
못잊어
진심을 그대에게
```

- 한 줄에 한 곡, 위에서부터 표시 순서. 앞뒤 공백은 무시한다.
- 곡 이름은 `tracks.json`의 곡명(별칭 적용 후 공식 곡명)과 정확히 일치해야 한다. `song-aliases.json`의 별칭으로 적어도 공식 곡명으로 바꿔 처리한다.
- 음원이 없는 곡은 화면에서 흐리게("아직 음원 없음") 표시되고, Actions 실행 때 Job summary에 "집중노래 중 음원 없는 곡"으로 경고만 남는다(빌드는 실패하지 않는다).
- 파일이 없거나 비어 있으면 집중노래 영역이 숨고 전체노래가 펼쳐진 채 시작한다.
- **수정 방법**: ① GitHub 웹에서 `data/focus-songs.txt` 열기 → 연필 아이콘 → 수정 → Commit changes, 또는 ② `Add file → Upload files`로 같은 이름 파일을 올려 덮어쓰기. 커밋 후 1~2분 뒤 페이지에 반영된다(Pages 자동 배포).

## 프로젝트 규칙

1. 모든 대화, 코드 주석, git commit 메시지는 한국어로 작성한다. 커밋 말머리는 `기능` / `수정` / `디자인` / `문서` 중에서 고른다. (예: `수정: 공지 페이지 링크 오류 정정`)
2. 지시하지 않은 기존 HTML/CSS/JS 코드를 임의로 삭제하거나 파일 전체를 재포맷하지 않는다.
3. 답변은 서론 없이 핵심만 간결하게 쓴다.
4. `git push` 전에 변경된 파일 내역을 먼저 요약해서 알린다.
