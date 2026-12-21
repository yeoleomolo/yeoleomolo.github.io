# 변경 요청서: 회비현황 로그인 — 팝업 없는 "페이지 이동" 방식 추가

- 선행: `REQ-tg-login.md` (v2). 대상: `telgrm/test/dues.html`, `CLAUDE.md`
- 배경: PC 브라우저의 팝업 로그인은 성공. **휴대폰(특히 텔레그램 앱 안 브라우저)은 팝업을 열 수 없어** 로그인 불가.
- 해결: 텔레그램 공식 OIDC **Authorization Code + PKCE** 흐름으로 같은 창에서 텔레그램 로그인 페이지로 이동했다가 돌아온다. 코드→토큰 교환은 Apps Script(v3, 사용자가 배포)가 Client Secret으로 수행한다.
- **모든 기기에서 이 방식을 기본**으로 쓴다(기존 팝업 코드는 삭제하지 말고 쓰지 않는 상태로 두거나 PC 전용 대안으로 남겨도 됨 — 계획에서 제안).
- 보안: Client Secret은 Apps Script 스크립트 속성에만. 페이지·저장소에 절대 넣지 않는다.

---

## 1. 로그인 시작 (버튼 클릭)

1. `code_verifier`: 암호학적 난수 32바이트 → base64url (43자 이상). `crypto.getRandomValues`.
2. `code_challenge` = base64url(SHA-256(code_verifier)) — `crypto.subtle.digest`.
3. `state`: 난수 16바이트 → base64url.
4. `sessionStorage`에 `{verifier, state, at: Date.now()}` 저장(키 `yeoleomolo.oauth`, try/catch).
5. **같은 창 이동**:
```
location.href = "https://oauth.telegram.org/auth"
  + "?client_id=" + clientId
  + "&redirect_uri=" + encodeURIComponent(location.origin + location.pathname)
  + "&response_type=code"
  + "&scope=" + encodeURIComponent("openid profile phone")
  + "&state=" + state
  + "&code_challenge=" + challenge
  + "&code_challenge_method=S256"
```
- `redirect_uri`는 BotFather Redirect URIs에 등록된 값과 **정확히 일치**해야 한다(쿼리·해시 없이 `origin + pathname`).

## 2. 돌아왔을 때 (`dues.html?code=…&state=…`)

1. 페이지 로드 시 URL에 `code`가 있으면:
   - `sessionStorage`의 state와 URL state가 다르거나, 저장 후 10분이 지났으면 → "로그인을 다시 시도해 주세요" (CSRF 방지).
   - 같으면 POST `{action:"tg_code", code, code_verifier, redirect_uri: location.origin + location.pathname}`.
2. **즉시** `history.replaceState`로 주소에서 `code`·`state` 제거, `sessionStorage` 항목 삭제(성공·실패 무관).
3. 응답 처리는 기존과 동일: `linked` → 세션 저장·성공 화면 / `need_link` → 이름+뒤4자리 폼 / 실패 → error 문구.
4. URL에 `error` 파라미터가 오면(사용자가 취소 등) "로그인이 취소되었습니다" 표시.

## 3. 화면

- 버튼 문구 그대로 "텔레그램으로 로그인". 누르면 "텔레그램 로그인 화면으로 이동합니다…" 표시 후 이동.
- 돌아와서 처리 중: "로그인 확인 중…".
- 팝업 관련 안내 문구(팝업 차단 해제 등)는 제거.

## 4. 완료 기준

- [ ] PC 크롬: 이동 → 로그인 → 돌아와 성공, 주소창에 code가 남지 않음
- [ ] **휴대폰 텔레그램 앱 안 브라우저**에서 성공
- [ ] 휴대폰 사파리에서 성공
- [ ] state 불일치(주소의 state를 일부러 바꿔 새로고침) → 재시도 안내
- [ ] 저장소에 Client Secret 없음(`git grep` 확인)
- [ ] CLAUDE.md: 로그인 방식(Authorization Code + PKCE, 교환은 Apps Script), BotFather Redirect URIs에 페이지 전체 주소 등록 필요(정식 전환 시 `…/telgrm/dues.html`), Apps Script 스크립트 속성 목록(CLIENT_ID, CLIENT_SECRET, SESSION_SECRET)
- [ ] 커밋 예: `수정: 회비현황 로그인을 팝업 없는 페이지 이동 방식으로 변경`
