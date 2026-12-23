/* 저녁 식단 & 냉장고 — Service Worker (Web Push 알림 + 홈 화면 아이콘 숫자 배지)
 *
 * - HTML·config.js 는 절대 캐시하지 않는다. fetch 리스너를 두지 않으므로
 *   모든 요청이 그대로 네트워크로 가고, 기존 ↻ 새로고침(캐시 우회) 동작도 그대로다.
 * - push: { title, body, badge, url } JSON 을 받아 알림 표시 + 앱 배지(숫자) 설정.
 * - notificationclick: 알림을 닫고 앱 창(https://freekassl.github.io/Dinner-fridge/)을 포커스하거나 새로 연다.
 * - 배지 해제는 앱(index.html)에서 visibilitychange·메뉴 확정 시 navigator.clearAppBadge() 로 한다.
 */

var APP_URL = 'https://freekassl.github.io/Dinner-fridge/';
var APP_SCOPE = 'https://freekassl.github.io/Dinner-fridge/';

self.addEventListener('install', function (event) {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', function (event) {
  var data = {};
  try {
    if (event.data) {
      try { data = event.data.json() || {}; }
      catch (e) { data = { body: event.data.text() }; }
    }
  } catch (e) { data = {}; }

  var title = (data && typeof data.title === 'string' && data.title.trim()) ? data.title.trim() : '저녁 냉장고';
  var bodyText = (data && typeof data.body === 'string') ? data.body : '오늘 저녁 메뉴를 골라 주세요';
  var badgeNum = (data && data.badge !== undefined && data.badge !== null) ? Number(data.badge) : 1;
  var badge = (isFinite(badgeNum) && badgeNum > 0) ? Math.floor(badgeNum) : 1;
  var targetUrl = (data && typeof data.url === 'string' && data.url.trim()) ? data.url.trim() : APP_URL;

  event.waitUntil((function () {
    var p = Promise.resolve();
    try {
      p = p.then(function () {
        try {
          if (self.registration && typeof self.registration.setAppBadge === 'function') {
            return self.registration.setAppBadge(badge).catch(function () {});
          }
          if (typeof self.navigator !== 'undefined' && self.navigator && typeof self.navigator.setAppBadge === 'function') {
            return self.navigator.setAppBadge(badge).catch(function () {});
          }
        } catch (e) {}
      });
    } catch (e) {}

    try {
      p = p.then(function () {
        try {
          var opts = {
            body: bodyText,
            icon: './icon-192.png',
            badge: './icon-192.png',
            tag: 'dinner-fridge-menu',
            data: { url: targetUrl }
          };
          return self.registration.showNotification(title, opts).catch(function () {
            /* tag/icon 등 옵션이 거부되면 최소 옵션으로 한 번 더 */
            try { return self.registration.showNotification(title, { body: bodyText, data: { url: targetUrl } }).catch(function () {}); }
            catch (e2) { return undefined; }
          });
        } catch (e) {}
      });
    } catch (e) {}

    return p;
  })());
});

self.addEventListener('notificationclick', function (event) {
  try { event.notification.close(); } catch (e) {}
  var targetUrl = APP_URL;
  try {
    var d = event.notification && event.notification.data;
    if (d && typeof d.url === 'string' && d.url.indexOf(APP_SCOPE) === 0) targetUrl = d.url;
  } catch (e) {}

  event.waitUntil((function () {
    return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      var arr = list || [];
      for (var i = 0; i < arr.length; i++) {
        var c = arr[i];
        if (c && typeof c.url === 'string' && c.url.indexOf(APP_SCOPE) === 0) {
          if (typeof c.focus === 'function') {
            return c.focus().catch(function () {});
          }
        }
      }
      if (self.clients && typeof self.clients.openWindow === 'function') {
        return self.clients.openWindow(targetUrl).catch(function () {});
      }
    }).catch(function () {});
  })());
});
