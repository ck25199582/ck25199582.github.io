/*
 * 正國管理系統 共用起訖日期選擇器
 *
 * 用法：
 *   <script src="/daterange.js"></script>
 *   DateRange.attach(開始input, 結束input, { onChange: (from, to) => {...} });
 *
 * 兩個 input 的 value 一律是 yyyy-mm-dd（空字串代表不限），原本讀 .value 的程式不用改。
 * 點任一欄會跳出月曆：先點開始日、再點結束日，中間整段會標起來；再點一次就重新選。
 * 程式改 input.value 之後呼叫 DateRange.refresh(input) 讓顯示同步（一般不需要，月曆打開時會重讀）。
 */
(function () {
  if (window.DateRange) return;
  var CSS = '' +
    '.dr-in{cursor:pointer;background:#fff url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%236b7280%27 stroke-width=%272%27%3E%3Crect x=%273%27 y=%275%27 width=%2718%27 height=%2716%27 rx=%272%27/%3E%3Cpath d=%27M3 10h18M8 3v4M16 3v4%27/%3E%3C/svg%3E") no-repeat right 8px center/16px;padding-right:28px!important;padding-left:10px!important;text-align:left;min-width:0}' +
    '@media(max-width:360px){.dr-in{background-image:none!important;padding:9px 8px!important;letter-spacing:-.3px}}' +
    '.dr-in.dr-on{border-color:#4ea3d3!important;box-shadow:0 0 0 3px rgba(78,163,211,.25)}' +
    '.dr-mask{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:1000;display:flex;align-items:flex-end;justify-content:center}' +
    '@media(min-width:600px){.dr-mask{align-items:center}}' +
    '.dr-box{background:#fff;width:100%;max-width:380px;border-radius:16px 16px 0 0;padding:14px 14px calc(14px + env(safe-area-inset-bottom));font-family:inherit;color:#1f2328;box-shadow:0 -4px 20px rgba(0,0,0,.15)}' +
    '@media(min-width:600px){.dr-box{border-radius:14px}}' +
    '.dr-sel{display:flex;gap:8px;margin-bottom:10px}' +
    '.dr-sel div{flex:1;border:1px solid #cfd3d8;border-radius:8px;padding:6px 10px;font-size:13px;color:#6b7280}' +
    '.dr-sel div b{display:block;font-size:16px;color:#1f2328;margin-top:2px;min-height:20px}' +
    '.dr-sel div.dr-cur{border-color:#2f4b8f;box-shadow:0 0 0 2px rgba(47,75,143,.15)}' +
    '.dr-hint{font-size:13px;color:#2f4b8f;text-align:center;margin:0 0 6px}' +
    '.dr-head{display:flex;align-items:center;justify-content:space-between;margin:4px 0 6px}' +
    '.dr-head b{font-size:16px}' +
    '.dr-head button{border:0;background:#f3f4f6;width:38px;height:34px;border-radius:8px;font-size:18px;cursor:pointer;color:#1f2328}' +
    '.dr-grid{display:grid;grid-template-columns:repeat(7,1fr);row-gap:2px;text-align:center}' +
    '.dr-grid span{font-size:12px;color:#6b7280;padding:4px 0}' +
    '.dr-grid button{border:0;background:none;height:40px;font-size:15px;cursor:pointer;color:#1f2328;font-family:inherit;padding:0}' +
    '.dr-grid button.dr-out{color:#c4c8ce}' +
    '.dr-grid button.dr-today{font-weight:700;text-decoration:underline}' +
    '.dr-grid button.dr-mid{background:#e6eef9}' +
    '.dr-grid button.dr-a,.dr-grid button.dr-b{background:#2f4b8f;color:#fff;font-weight:600}' +
    '.dr-grid button.dr-a{border-radius:20px 0 0 20px}.dr-grid button.dr-b{border-radius:0 20px 20px 0}.dr-grid button.dr-a.dr-b{border-radius:20px}' +
    '.dr-foot{display:flex;gap:8px;margin-top:12px}' +
    '.dr-foot button{flex:1;padding:11px 0;border-radius:8px;font-size:15px;cursor:pointer;font-family:inherit;border:1px solid #2f4b8f;background:#fff;color:#2f4b8f}' +
    '.dr-foot button.dr-ok{background:#2f4b8f;color:#fff}';
  var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var fmt = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var parse = function (s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
  var show = function (s) { return s ? s.replace(/-/g, '/') : '不限'; };

  function open(pair, which) {
    var a = pair.from.value || '', b = pair.to.value || '';
    var step = which === 'to' && a ? 1 : 0;          // 0 = 下一下點的是開始日，1 = 結束日
    var base = parse(which === 'to' ? (b || a) : (a || b)) || new Date();
    var y = base.getFullYear(), m = base.getMonth();
    var today = fmt(new Date());

    var mask = document.createElement('div'); mask.className = 'dr-mask';
    var box = document.createElement('div'); box.className = 'dr-box';
    mask.appendChild(box); document.body.appendChild(mask);
    pair.from.classList.add('dr-on'); pair.to.classList.add('dr-on');

    function draw() {
      var first = new Date(y, m, 1), start = new Date(y, m, 1 - first.getDay());
      var h = '<div class="dr-sel"><div class="' + (step === 0 ? 'dr-cur' : '') + '" data-s="0">開始日期<b>' + show(a) + '</b></div>' +
        '<div class="' + (step === 1 ? 'dr-cur' : '') + '" data-s="1">結束日期<b>' + show(b) + '</b></div></div>' +
        '<p class="dr-hint">' + (step === 0 ? '請點開始日期' : '請點結束日期') + '</p>' +
        '<div class="dr-head"><button data-n="-1" aria-label="上個月">‹</button><b>' + y + ' 年 ' + (m + 1) + ' 月</b><button data-n="1" aria-label="下個月">›</button></div>' +
        '<div class="dr-grid">' + '日一二三四五六'.split('').map(function (w) { return '<span>' + w + '</span>'; }).join('');
      for (var i = 0; i < 42; i++) {
        var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i), k = fmt(d), c = [];
        if (d.getMonth() !== m) c.push('dr-out');
        if (k === today) c.push('dr-today');
        if (a && k === a) c.push('dr-a');
        if (b && k === b) c.push('dr-b');
        if (a && b && k > a && k < b) c.push('dr-mid');
        h += '<button data-d="' + k + '" class="' + c.join(' ') + '">' + d.getDate() + '</button>';
      }
      h += '</div><div class="dr-foot"><button data-x="clear">清除日期</button><button class="dr-ok" data-x="ok">完成</button></div>';
      box.innerHTML = h;
    }

    function close(apply) {
      mask.remove();
      pair.from.classList.remove('dr-on'); pair.to.classList.remove('dr-on');
      if (!apply) return;
      if (a && !b) b = a;
      var changed = pair.from.value !== a || pair.to.value !== b;
      pair.from.value = a; pair.to.value = b;
      if (changed && pair.opt.onChange) pair.opt.onChange(a, b);
    }

    box.addEventListener('click', function (e) {
      var t = e.target.closest('button,[data-s]'); if (!t) return;
      if (t.dataset.s) { step = +t.dataset.s; draw(); return; }
      if (t.dataset.n) { m += +t.dataset.n; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } draw(); return; }
      if (t.dataset.x === 'clear') { a = ''; b = ''; step = 0; draw(); return; }
      if (t.dataset.x === 'ok') { close(true); return; }
      var k = t.dataset.d; if (!k) return;
      if (step === 0) { a = k; if (b && b < a) b = ''; step = 1; draw(); return; }
      if (k < a) { b = a; a = k; } else b = k;
      draw();
      setTimeout(function () { close(true); }, 250);   // 選完結束日就自動套用
    });
    mask.addEventListener('click', function (e) { if (e.target === mask) close(false); });
    draw();
  }

  window.DateRange = {
    attach: function (from, to, opt) {
      var pair = { from: from, to: to, opt: opt || {} };
      [from, to].forEach(function (el, i) {
        el.type = 'text'; el.readOnly = true; el.classList.add('dr-in');
        el.setAttribute('inputmode', 'none');
        if (!el.placeholder) el.placeholder = '不限';
        el.addEventListener('click', function () { open(pair, i ? 'to' : 'from'); });
      });
      return pair;
    },
    refresh: function () {}
  };
})();
