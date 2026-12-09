// 全系統共用登入：密碼只在首頁輸入一次，各子系統（含機具人員登記系統）都從這裡讀。
// 後台每次都還是會驗證密碼；這裡只是讓同一支手機/電腦不用重複輸入。
(function () {
  // zg_pw 是新的共用鑰匙；舊的 wt_pw / ds_pw / td_pw 一起寫，舊版頁面也能沿用
  var KEYS = ['zg_pw', 'wt_pw', 'ds_pw', 'td_pw'];
  function ls(fn) { try { return fn(window.localStorage); } catch (e) { return null; } }
  var A = window.ZGAuth = {
    get: function () {
      for (var i = 0; i < KEYS.length; i++) { var v = ls(function (s) { return s.getItem(KEYS[i]); }); if (v) return v; }
      return '';
    },
    set: function (pw) { KEYS.forEach(function (k) { ls(function (s) { s.setItem(k, pw); }); }); },
    clear: function () {
      KEYS.concat(['td_cache']).forEach(function (k) { ls(function (s) { s.removeItem(k); }); });
    },
    // 沒登入：回首頁登入，登入後自動回到原本這頁
    login: function (msg) {
      var next = location.pathname + location.search + location.hash;
      location.replace('/?next=' + encodeURIComponent(next) + (msg ? '&msg=' + encodeURIComponent(msg) : ''));
    },
    // 後台說密碼錯（例如密碼改了）：清掉、回首頁重新登入
    expired: function () { A.clear(); A.login('密碼已變更，請重新登入'); },
    logout: function () { A.clear(); location.href = '/'; }
  };
})();
