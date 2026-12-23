# 저녁 식단 & 냉장고

가족이 함께 고르는 저녁 메뉴와 냉장고 재료 — 아이폰 **홈 화면에 추가**해서 앱처럼 쓰는 사파리 웹앱.

- 주소: https://freekassl.github.io/dinner-fridge/
- 동기화 시트: https://docs.google.com/spreadsheets/d/15IZKynCoyZApyO0nk2m-g8cjWgkrIVkX47FACIM1Rbg/edit

## 아이폰에 앱처럼 두기

1. 아이폰 **사파리**에서 위 주소를 엽니다.
2. 아래 **공유(⬆︎)** → **홈 화면에 추가** → 이름은 `저녁냉장고` 그대로 **추가**.
3. 홈 화면의 냉장고 아이콘으로 열면 주소창 없는 앱 화면으로 뜹니다. 아내분 폰에도 같은 주소를 보내 똑같이 추가하면 됩니다.

## 화면

- 왼쪽: 메뉴 3가지(1번은 항상 `0원 · 냉장고만`) + `🔄 다른 메뉴 더 보여줘`(4세트 순환)
- 오른쪽: 냉장고 칸 — 재료를 누르면 이름·양·보관 위치 수정/삭제, `+ 재료 추가`
- 아래: 고른 메뉴 상세 — 0원 메뉴는 냉장고 사용량, 장보기 메뉴는 쿠팡 로켓프레시 체크리스트(확인된 상품만 링크)와 남을 재료 메모
- `이 메뉴로 확정하기` → 화면에 `✓ 확정됨` 배지 + 기록(동기화 연결 시 시트 `history`에도 한 줄)

## 실시간 동기화 켜기 (Google 시트 + Apps Script)

시트 `저녁 식단 & 냉장고`에 `state` / `history` 두 탭이 이미 준비돼 있습니다.

1. 시트를 열고 **확장 프로그램 → Apps Script**.
2. 저장소의 [`Code.gs`](Code.gs) 내용을 통째로 붙여넣고 저장.
3. **배포 → 새 배포** → 유형 **웹 앱** → 실행: **나** → 액세스: **모든 사용자** → **배포**.
4. 나온 웹 앱 URL(`https://script.google.com/macros/s/…/exec`)을 복사해 [`config.js`](config.js)의 `DINNER_FRIDGE_API_URL`에 붙여넣고 커밋·푸시.
5. 두 폰에서 앱을 다시 열면 오른쪽 위 상태가 `실시간 동기화됨`으로 바뀝니다. (변경 즉시 저장 + 15초마다 확인)

`config.js`가 비어 있으면 `로컬 모드 · 시트 연동 전`으로 이 기기에만 저장됩니다.

## 시트 `state` 키

| key | 설명 |
| --- | --- |
| `fridge_items_v1` | 냉장고 재료 JSON (`id, emoji, name, amt, place`) |
| `menu_set_idx_v1` | 보여 줄 메뉴 세트(0~3) |
| `selected_menu_id_v1` | 고른 메뉴 id (`s1_m1` …) |
| `shop_checks_v1` | 장보기 체크 JSON |
| `confirmed_v1` | 마지막 확정 기록 JSON |
| `date_label_v1` | (선택) 머리말 날짜, 예 `12/24(목)` — 없으면 내일 날짜 자동 |
| `evening_note_v1` | (선택) 머리말 설명, 예 `퇴근 후 일정 없음` |
| `menu_sets_v1` | (선택) 동적 메뉴 세트 JSON 문자열 `[[menuItem, ...], ...]` — 없거나 깨지면 기본 4세트로 폴백. 스키마는 `dynamic-menu-schema.md` |
| `menu_meta_v1` | (선택) 메뉴 위 배지 JSON 문자열 `{"date":"2026-12-24","mode":"자녀해결","reason":"송년회 예서네 (19:00~23:00)"}` |
| `depleted_items_v1` | (선택) 떨어진 것 보충 JSON 배열 `[{k,n,q,price?,tag?,url?}]` — 값이 있고 `menu_meta_v1.mode`가 `자녀해결`이면 고른 메뉴와 무관하게 '떨어진 것 보충' 섹션 표시(체크는 `shop_checks_v1` 공유). 없거나 비면 숨김 |
| `updated_at` | 마지막 변경 시각 |

## 파일

- `index.html` — 앱 본체 (스타일·스크립트 내장)
- `config.js` — 동기화 API 주소
- `Code.gs` — Google Apps Script 동기화 서버 (시트에 붙여넣는 파일)
- `manifest.json`, `icon-180.png`, `icon-192.png`, `icon-512.png`, `favicon.svg` — 홈 화면 아이콘·PWA 설정
- `icon.svg` — 아이콘 원본
