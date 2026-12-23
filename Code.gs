/**
 * 저녁 식단 & 냉장고 — Google Sheets 동기화 API (Apps Script, 단일 파일)
 *
 * 사용법
 *  1) 이 코드를 구글 시트 「저녁 식단 & 냉장고」에서 [확장 프로그램 → Apps Script]로 열고
 *     기본 파일(Code.gs) 내용을 통째로 붙여넣은 뒤 저장(Ctrl+S)합니다.
 *  2) [배포 → 새 배포] → 유형: 웹 앱
 *       · 다음 사용자로 실행: 나
 *       · 액세스 권한: 모든 사용자
 *     → 배포 → 나오는 "웹 앱 URL"(https://script.google.com/macros/s/…/exec)을 복사합니다.
 *  3) GitHub 저장소의 config.js 에서 window.DINNER_FRIDGE_API_URL 에 그 URL을 붙여넣고 저장합니다.
 *     (저장소는 비밀 토큰을 담지 않습니다. URL만 적히고, 데이터는 이 시트에만 있습니다.)
 *
 * 시트 구성
 *  · state   : A열 key / B열 value (값은 모두 문자열, JSON은 문자열로 저장)
 *      fridge_items_v1     냉장고 재료 JSON 배열
 *      menu_set_idx_v1     현재 메뉴 세트 번호(0부터)
 *      selected_menu_id_v1 선택한 메뉴 id
 *      shop_checks_v1      쿠팡 장보기 체크 JSON
 *      confirmed_v1        마지막 확정 기록 JSON
 *      date_label_v1       (선택) 머리말 날짜 표시, 예: "12/24(목)"
 *      evening_note_v1     (선택) 머리말 일정 설명, 예: "퇴근 후 일정 없음"
 *      updated_at          마지막 변경 시각(서버가 기록)
 *  · history : timestamp | menu_id | menu_title | by | note  (확정할 때마다 한 줄 추가)
 *
 * 통신 규약
 *  · GET  … { ok: true, state: {키:값}, history: [...] }  (JSON, CORS 허용. ?callback= 이면 JSONP)
 *  · POST … 본문은 JSON, Content-Type: text/plain (브라우저 사전 요청 CORS 문제를 피하려고)
 *      { action: 'set_state', patch: { 키: 값, ... } }   → 받은 키만 합쳐 저장
 *      { action: 'confirm_menu', menu_id, menu_title, by, note, set_idx }
 *        → history에 한 줄 추가 + selected_menu / confirmed / updated_at 갱신
 *  · LockService 스크립트 잠금으로 두 대의 폰이 동시에 저장해도 서로 덮어쓰지 않습니다.
 */

var STATE_TAB = 'state';
var HISTORY_TAB = 'history';
var HISTORY_LIMIT = 30;

/* ---------- HTTP 진입점 ---------- */

function doGet(e) {
  var callback = (e && e.parameter && e.parameter.callback) ? String(e.parameter.callback) : '';
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureTabs_(ss);
    var state = readState_(ss);
    var history = readHistory_(ss, HISTORY_LIMIT);
    return output_({ ok: true, state: state, history: history, server_time: new Date().toISOString() }, callback);
  } catch (err) {
    return output_({ ok: false, error: String((err && err.message) || err) }, callback);
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureTabs_(ss);
    var action = String(body.action || 'set_state');
    if (action === 'set_state') {
      applyPatch_(ss, body.patch || body.state || {});
    } else if (action === 'confirm_menu') {
      applyConfirm_(ss, body);
    } else {
      throw new Error('unknown action: ' + action);
    }
    return output_({
      ok: true,
      state: readState_(ss),
      history: readHistory_(ss, HISTORY_LIMIT),
      server_time: new Date().toISOString()
    }, '');
  } catch (err) {
    return output_({ ok: false, error: String((err && err.message) || err) }, '');
  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}

/* ---------- 응답 ---------- */

function output_(obj, callback) {
  var json = JSON.stringify(obj);
  if (callback) {
    return ContentService.createTextOutput(callback + '(' + json + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- 시트 준비 ---------- */

function ensureTabs_(ss) {
  var st = ss.getSheetByName(STATE_TAB);
  if (!st) st = ss.insertSheet(STATE_TAB);
  if (st.getLastRow() === 0) st.getRange(1, 1, 1, 2).setValues([['key', 'value']]);

  var hi = ss.getSheetByName(HISTORY_TAB);
  if (!hi) hi = ss.insertSheet(HISTORY_TAB);
  if (hi.getLastRow() === 0) hi.getRange(1, 1, 1, 5).setValues([['timestamp', 'menu_id', 'menu_title', 'by', 'note']]);
}

/* ---------- 읽기 ---------- */

function readState_(ss) {
  var state = {};
  var sh = ss.getSheetByName(STATE_TAB);
  if (!sh) return state;
  var last = sh.getLastRow();
  if (last < 2) return state;
  var vals = sh.getRange(2, 1, last - 1, 2).getValues();
  for (var i = 0; i < vals.length; i++) {
    var k = String(vals[i][0] == null ? '' : vals[i][0]).trim();
    if (!k) continue;
    var v = vals[i][1];
    if (v instanceof Date) v = v.toISOString();
    state[k] = (v == null) ? '' : String(v);
  }
  return state;
}

function readHistory_(ss, limit) {
  var out = [];
  var sh = ss.getSheetByName(HISTORY_TAB);
  if (!sh) return out;
  var last = sh.getLastRow();
  if (last < 2) return out;
  var start = Math.max(2, last - limit + 1);
  var vals = sh.getRange(start, 1, last - start + 1, 5).getValues();
  for (var i = vals.length - 1; i >= 0; i--) {   /* 최신이 먼저 */
    var r = vals[i];
    var ts = (r[0] instanceof Date) ? r[0].toISOString() : String(r[0] == null ? '' : r[0]);
    var mid = String(r[1] == null ? '' : r[1]);
    if (!ts && !mid) continue;
    out.push({
      timestamp: ts,
      menu_id: mid,
      menu_title: String(r[2] == null ? '' : r[2]),
      by: String(r[3] == null ? '' : r[3]),
      note: String(r[4] == null ? '' : r[4])
    });
  }
  return out;
}

/* ---------- 쓰기 ---------- */

function keyRowMap_(sh) {
  var map = {};
  var last = sh.getLastRow();
  if (last < 1) return map;
  var keys = sh.getRange(1, 1, last, 1).getValues();
  for (var i = 0; i < keys.length; i++) {
    var k = String(keys[i][0] == null ? '' : keys[i][0]).trim();
    if (k) map[k] = i + 1;
  }
  return map;
}

function writeKey_(sh, map, key, value) {
  var str = (value == null) ? '' : String(value);
  var row = map[key];
  if (!row) {
    row = Math.max(sh.getLastRow(), 1) + 1;
    var kc = sh.getRange(row, 1);
    kc.setNumberFormat('@');
    kc.setValue(key);
    map[key] = row;
  }
  var vc = sh.getRange(row, 2);
  vc.setNumberFormat('@');
  vc.setValue(str);
}

function applyPatch_(ss, patch) {
  var sh = ss.getSheetByName(STATE_TAB);
  var map = keyRowMap_(sh);
  var keys = Object.keys(patch || {});
  for (var i = 0; i < keys.length; i++) {
    var key = keys[i];
    if (key === 'updated_at') continue;
    var v = patch[key];
    if (v === undefined || v === null) continue;
    var str = (typeof v === 'string') ? v : JSON.stringify(v);
    writeKey_(sh, map, key, str);
  }
  writeKey_(sh, map, 'updated_at', new Date().toISOString());
}

function applyConfirm_(ss, body) {
  var sh = ss.getSheetByName(STATE_TAB);
  var map = keyRowMap_(sh);
  var now = new Date().toISOString();
  var rec = {
    menu_id: String(body.menu_id || ''),
    menu_title: String(body.menu_title || ''),
    by: String(body.by || ''),
    note: String(body.note || ''),
    at: now
  };
  var hist = ss.getSheetByName(HISTORY_TAB);
  var row = Math.max(hist.getLastRow(), 1) + 1;
  var rng = hist.getRange(row, 1, 1, 5);
  rng.setNumberFormat('@');
  rng.setValues([[now, rec.menu_id, rec.menu_title, rec.by, rec.note]]);

  writeKey_(sh, map, 'selected_menu_id_v1', rec.menu_id);
  writeKey_(sh, map, 'confirmed_v1', JSON.stringify(rec));
  if (body.set_idx !== undefined && body.set_idx !== null && body.set_idx !== '') {
    writeKey_(sh, map, 'menu_set_idx_v1', String(body.set_idx));
  }
  writeKey_(sh, map, 'updated_at', now);
}
