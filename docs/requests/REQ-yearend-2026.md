# 변경 요청서: 공지 페이지 "2026년을 보내며" 메시지 입력

- 대상: `telgrm/notice.html` (연습 자료 섹션 **바로 위**에 새 섹션 추가)
- 저장 위치: 구글 시트 "한해를보내며" (내 드라이브 / 00.여러모로합창-단무장-2026송년회) — 시트에 붙인 Apps Script 웹앱이 저장
- 저장 항목: 저장시각(KST), 필명, 멘트 — 시트는 **비공개 유지**, 페이지에는 저장 결과만 표시(목록 공개 안 함)
- CLAUDE.md 규칙을 따른다(한국어 커밋, 기존 코드 임의 삭제 금지, 푸시 전 변경 요약).

---

## 1. 설정 파일

`data/yearend.json` (신규)

```json
{
  "enabled": true,
  "endpoint": "https://script.google.com/macros/s/<배포ID>/exec",
  "until": "2026-12-31"
}
```

- `enabled: false` 이거나 오늘(KST)이 `until` 이후면 섹션을 숨긴다.
- `endpoint` 값은 사용자가 Apps Script 배포 후 채운다. 비어 있으면 섹션을 숨긴다.
- 파일을 못 읽어도 공지 페이지 나머지는 정상 동작해야 한다.

## 2. 화면

```
🎄 2026년을 보내며
한 해 동안 함께 노래한 단원들에게 하고 싶은 말을 남겨 주세요.

필명   [________________]           (20자 이내)
멘트   [                          ]
       [                          ]  0 / 300
                          [ 남기기 ]
```

- notice.html의 기존 디자인 토큰(`.card`, 색상, 폰트)을 그대로 사용. 모바일 우선, 입력칸·버튼 높이 최소 44px.
- 필명 `maxlength=20`, 멘트 `maxlength=300` + 글자 수 표시.
- 필명은 localStorage(`yearend.name`)에 기억해 다음 방문 때 자동 입력(try/catch).
- 사람에게 보이지 않는 스팸 방지 입력칸 `website`(화면 밖으로 숨김, `tabindex=-1`, `autocomplete=off`)를 둔다.

## 3. 저장 동작

- `fetch(endpoint, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ name, message, website }) })`
  - `text/plain`으로 보내야 CORS 사전요청 없이 Apps Script로 전달된다.
- 응답 `{ ok: true }` → "저장되었습니다. 고맙습니다 🙏" 표시, 멘트 칸 비우기(필명은 유지).
- 응답 `{ ok: false, error }` → error 문구 표시.
- 네트워크 실패 → "저장하지 못했습니다. 잠시 후 다시 시도해 주세요."
- 전송 중에는 버튼 비활성화 + "저장 중…" 표시(중복 저장 방지).
- 저장 후 3초 안에 다시 누르는 것도 막는다.

## 4. 완료 기준

- [ ] `data/yearend.json`의 endpoint가 비어 있을 때 섹션이 보이지 않고 페이지 정상
- [ ] endpoint 설정 후 로컬(`python3 -m http.server`)에서 저장 → 시트에 한 줄 추가 확인
- [ ] 21자 필명·301자 멘트는 입력 단계에서 막힘
- [ ] 텔레그램 내장 브라우저(모바일)에서 저장 확인
- [ ] CLAUDE.md에 `data/yearend.json` 설명과 "행사 종료 후 enabled=false" 한 줄 추가
- [ ] 커밋 예: `기능: 공지 페이지에 2026년을 보내며 메시지 입력 추가`