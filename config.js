/* 저녁 식단 & 냉장고 — 동기화 API 주소 설정
 *
 * 1) 구글 시트(저녁 식단 & 냉장고)를 열고 → 확장 프로그램 → Apps Script
 * 2) 저장소의 Code.gs 내용을 통째로 붙여넣고 저장
 * 3) 배포 → 새 배포 → 유형 "웹 앱" → 실행: 나 / 액세스: 모든 사용자 → 배포
 * 4) 나온 웹 앱 URL을 아래 따옴표 안에 붙여넣고 저장(커밋·푸시)하면
 *    두 분의 폰이 같은 시트와 실시간으로 동기화됩니다.
 *
 * 비워 두면( "") 이 기기에만 저장하는 "로컬 모드"로 동작합니다.
 */
window.DINNER_FRIDGE_API_URL = "https://script.google.com/macros/s/AKfycbxcGBpfOojEtkjMvuNjX03G68fQo7ryzgchXVWolvcInb_7dLtgtwutEbwbqsL2yQuN/exec";
