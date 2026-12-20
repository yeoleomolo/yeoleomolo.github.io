# 변경 요청서: 회비현황 텔레그램 로그인 (테스트 단계) — v2, 새 Telegram Login(OIDC)

- 대상: `telgrm/dues.html`, `data/auth.json`(신규), `CLAUDE.md`
- 범위: **로그인·단원명부 연결·로그인 상태 표시까지만.** 회비 표시는 다음 단계.
- 서버: 단원명부 시트에 붙인 Apps Script 웹앱(별도 제공 `Code.gs` v2, 사용자가 직접 배포).
- 텔레그램 로그인: `https://oauth.telegram.org/js/telegram-login.js` (새 OIDC 방식). 옛 `telegram-widget.js`(data-telegram-login, hash 방식)는 쓰지 않는다.
- 보안 원칙: 저장소에는 Client ID(공개값)와 웹앱 주소만. 봇 토큰·Client Secret·세션 비밀값은 저장소에 절대 넣지 않는다. 화면·응답에 이름·전화번호 표시 금지(ID·별칭·성부만).
- CLAUDE.md 규칙 준수.

---

## 1. 설정 `data/auth.json`

```json
{ "enabled": true, "endpoint": "", "clientId": "" }
```
- endpoint나 clientId가 비면 "로그인 준비 중" 안내만.

## 2. 흐름

```
[텔레그램으로 로그인] 버튼 클릭
 1) POST {action:"nonce"} → {nonce, nonceToken}
 2) Telegram.Login.auth({ client_id: Number(clientId), scope: ["profile","phone"], lang: "ko", nonce }, callback)
    → callback(result): result.id_token 이 있으면 3), result.error 면 오류 표시
 3) POST {action:"tg_login", nonceToken, id_token}
    ├ status "linked"    → session 저장 → 성공 메시지
    ├ status "need_link" → (전화번호 제공 거부 시) 이름 + 전화번호 뒤 4자리 폼
    │      → POST {action:"link", linkToken, name, phone4}
    └ ok:false           → error 문구 그대로
재방문: session 있으면 POST {action:"me", session} → 성공 / 실패 시 session 삭제
[로그아웃] → session 삭제
```

- 스크립트: `<script async src="https://oauth.telegram.org/js/telegram-login.js?6"></script>` 로드 후 버튼 클릭 시 `Telegram.Login.auth(...)` 호출(팝업). 버튼은 직접 만든 버튼(사이트 디자인 토큰 사용).
- scope에 `write`(봇 메시지 권한)는 **넣지 않는다**.
- `result.user`(브라우저에서 디코딩된 값)는 **신뢰하지 않는다** — 화면 표시용으로도 쓰지 말고, 서버 응답의 `member`만 사용.
- 모든 POST: `Content-Type: text/plain;charset=utf-8`.
- session은 localStorage `yeoleomolo.session`(try/catch). id_token·nonce·이름·번호는 저장하지 않는다.
- 페이지에 `Cross-Origin-Opener-Policy: same-origin` 메타/헤더를 두지 않는다(팝업이 깨짐).
- 전송 중 버튼 비활성화, 네트워크 실패 문구, 팝업이 막혔을 때 "팝업 차단을 해제하거나 브라우저에서 열어 주세요" 안내.

## 3. 화면 문구 (테스트용)

- 로그인 전: "회비현황은 본인 것만 볼 수 있어요. 텔레그램으로 로그인해 주세요. (처음 한 번, 텔레그램에서 전화번호 제공에 동의해 주시면 단원명부와 자동으로 연결됩니다. 전화번호는 확인에만 쓰고 저장하지 않습니다.)"
- 성공: "✅ 로그인 성공 — {alias}님 ({part})" + "회비 현황은 준비 중입니다." + [로그아웃]
- 실패: 서버 error 문구 + [다시 시도]

## 4. 완료 기준 (사용자와 함께 확인)

- [ ] PC 브라우저: 로그인 → 전화번호 동의 → 자동 연결 → 성공 메시지, 단원명부에 텔레그램ID·연결일시 기록
- [ ] 재방문 자동 로그인 유지, 로그아웃 동작
- [ ] 전화번호 동의 거부 → 이름+뒤4자리 폼 → 연결
- [ ] **텔레그램 앱 내장 브라우저**와 휴대폰 사파리/크롬에서 팝업 로그인 동작 여부 확인(결과 보고)
- [ ] 저장소에 토큰·비밀값·이름·전화번호 없음(`git grep` 확인)
- [ ] CLAUDE.md: 로그인 구조(OIDC id_token → Apps Script 검증), `data/auth.json`, 비밀값 보관 위치, 개인정보는 Apps Script 응답으로만
- [ ] 커밋 예: `기능: 회비현황 텔레그램 로그인 테스트 페이지 추가`
