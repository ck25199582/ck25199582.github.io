/*
 * 正國管理系統：共用自動更新
 *
 * 使用方式：在每個頁面的 <head> 加一行
 *   <script src="/autoupdate.js" defer></script>
 *
 * 1. 系統更新：回到畫面時、以及每 5 分鐘，檢查網站上的頁面是不是比手機上的新。
 *    有新版時，沒在填資料就直接重新載入；正在填資料就顯示「有新版本」提示條，點一下再更新，不會把填到一半的內容洗掉。
 * 2. 資料更新：畫面開著時每 60 秒、以及回到畫面時，送出 autoupdate:data 事件，
 *    有後端資料的頁面監聽這個事件去抓最新資料（例如：window.addEventListener('autoupdate:data', refresh)）。
 *
 * 頁面可自訂「現在能不能重新載入」：
 *   window.AutoUpdate.canReload = () => 沒有未存檔的內容;
 */
(function () {
  'use strict';
  var VERSION_MS = 5 * 60 * 1000; // 檢查新版本的間隔
  var DATA_MS = 60 * 1000;        // 通知頁面更新資料的間隔
  var IDLE_MS = 2 * 60 * 1000;    // 最後一次打字後多久算「沒在填資料」

  var loadedAt = Date.parse(document.lastModified) || 0; // 手機上這份頁面的版本時間（伺服器 Last-Modified）
  var baseTag = null;      // 沒有 Last-Modified 時，用 ETag 比對
  var lastInput = 0;
  var lastVersionCheck = 0;
  var pending = false;     // 已發現新版本，等待重新載入
  var checking = false;

  var AU = (window.AutoUpdate = window.AutoUpdate || {});

  document.addEventListener('input', function () { lastInput = Date.now(); }, true);
  document.addEventListener('change', function () { lastInput = Date.now(); }, true);

  function typing() {
    var a = document.activeElement;
    return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || a && a.isContentEditable;
  }

  function safeToReload() {
    if (document.visibilityState !== 'visible') return !typing();
    if (typing() || Date.now() - lastInput < IDLE_MS) return false;
    try { if (typeof AU.canReload === 'function' && !AU.canReload()) return false; } catch (e) {}
    return true;
  }

  function reload() {
    try { sessionStorage.setItem('au_reloaded', String(Date.now())); } catch (e) {}
    location.reload();
  }

  function showBanner() {
    if (document.getElementById('au-banner')) return;
    var b = document.createElement('div');
    b.id = 'au-banner';
    b.setAttribute('role', 'button');
    b.textContent = '系統有新版本，填完資料後點這裡更新';
    b.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:9999;' +
      'background:#2f4b8f;color:#fff;padding:12px 14px;border-radius:10px;font-size:15px;text-align:center;' +
      'box-shadow:0 4px 14px rgba(0,0,0,.25);cursor:pointer';
    b.onclick = reload;
    document.body.appendChild(b);
  }

  function onNewVersion() {
    pending = true;
    if (safeToReload()) reload(); else showBanner();
  }

  function checkVersion() {
    if (checking || pending || !window.fetch) return;
    // 剛因新版重新載入過就先不要再檢查，避免 CDN 還沒更新完時一直重整
    try {
      var r = +sessionStorage.getItem('au_reloaded') || 0;
      if (Date.now() - r < 60 * 1000) return;
    } catch (e) {}
    checking = true;
    lastVersionCheck = Date.now();
    var url = location.pathname + (location.pathname.indexOf('?') < 0 ? '?' : '&') + '_au=' + Date.now();
    fetch(url, { cache: 'no-store', method: 'HEAD' })
      .then(function (res) {
        if (!res.ok) return;
        var lm = Date.parse(res.headers.get('last-modified') || '');
        var tag = res.headers.get('etag');
        if (lm && loadedAt) {
          if (lm - loadedAt > 1000) onNewVersion();
        } else if (tag) {
          if (baseTag === null) baseTag = tag;
          else if (tag !== baseTag) onNewVersion();
        }
      })
      .catch(function () {})
      .then(function () { checking = false; });
  }

  var lastData = 0;
  function pingData() {
    if (document.visibilityState !== 'visible') return;
    lastData = Date.now();
    try { window.dispatchEvent(new CustomEvent('autoupdate:data')); } catch (e) {}
  }

  function onVisible() {
    if (document.visibilityState !== 'visible') return;
    if (pending && safeToReload()) return reload();
    if (Date.now() - lastVersionCheck > 15 * 1000) checkVersion();
    if (Date.now() - lastData > 10 * 1000) pingData();
  }

  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('pageshow', function (e) { if (e.persisted) onVisible(); });
  window.addEventListener('online', onVisible);
  window.addEventListener('focus', onVisible);

  setInterval(function () {
    if (document.visibilityState !== 'visible') return;
    if (pending) { if (safeToReload()) reload(); return; }
    if (Date.now() - lastVersionCheck >= VERSION_MS) checkVersion();
  }, 30 * 1000);
  setInterval(pingData, DATA_MS);

  AU.check = checkVersion;
  checkVersion(); // 一打開就檢查：手機若拿到舊的快取版本，會馬上換成新版
})();
