// Web demo host page (docs/WEB-DEMO.md). Phones get the app full screen at app/. Desktops and tablets get it inside
// a phone drawn in host.css, at a real phone viewport (393 wide), scaled down to fit the window.
(function () {
  // Same test as the app's frame-check.js, so the two pages never bounce between each other
  var narrow = window.matchMedia('(max-width: 600px)').matches;
  var phone = window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches &&
    Math.min(screen.width, screen.height) < 600;
  if (narrow || phone) { location.replace('app/' + location.search); return; }

  var W = 421, H = 880; // the device's natural size in host.css

  function fit() {
    var fitEl = document.getElementById('fit');
    var stacked = window.matchMedia('(max-width: 900px)').matches;
    var pitch = document.querySelector('.pitch');
    var availH = window.innerHeight - (stacked ? 40 + 22 + pitch.offsetHeight : 48);
    var availW = stacked ? window.innerWidth - 40 : window.innerWidth - 64 - 72 - pitch.offsetWidth;
    var s = Math.min(1, availH / H, availW / W);
    document.documentElement.style.setProperty('--s', String(Math.max(0.4, s)));
    fitEl.style.visibility = 'visible';
  }

  function clock() {
    var d = new Date(), h = d.getHours() % 12 || 12, m = d.getMinutes();
    document.getElementById('clock').textContent = h + ':' + (m < 10 ? '0' : '') + m;
  }

  // Inside the phone the mouse acts like a finger: drag to scroll (with a little fling), and a drag never counts as a
  // tap. The wheel already works. The app is same-origin, so this wires into its document after each load.
  function wireTouch(frame) {
    var win = frame.contentWindow, doc;
    try { doc = frame.contentDocument; } catch (e) { return; }
    if (!doc || !doc.head || doc.__demoTouch) return;
    doc.__demoTouch = true;
    var css = doc.createElement('style');
    css.textContent = 'html,body{overscroll-behavior:none}' +
      '.demo-drag,.demo-drag *{user-select:none!important;-webkit-user-select:none!important;cursor:grabbing!important}';
    doc.head.appendChild(css);

    var d = null, eatClick = false, fling = 0;
    var SKIP = 'input,textarea,select,[contenteditable="true"],[role="slider"],[role="adjustable"]';

    function scrollers(el) {
      var out = [];
      for (; el && el.nodeType === 1 && el !== doc.documentElement; el = el.parentElement) {
        var cs = win.getComputedStyle(el);
        var y = /(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1;
        var x = /(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1;
        if (x || y) out.push({ el: el, x: x, y: y });
      }
      return out;
    }

    doc.addEventListener('mousedown', function (e) {
      cancelAnimationFrame(fling);
      if (e.button !== 0 || (e.target.closest && e.target.closest(SKIP))) { d = null; return; }
      d = { x0: e.clientX, y0: e.clientY, list: scrollers(e.target), on: null, last: e.clientY, lastX: e.clientX, t: performance.now(), v: 0 };
    }, true);

    doc.addEventListener('mousemove', function (e) {
      if (!d) return;
      var dx = e.clientX - d.x0, dy = e.clientY - d.y0;
      if (!d.on) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        var vertical = Math.abs(dy) >= Math.abs(dx);
        var pick = d.list.filter(function (s) { return vertical ? s.y : s.x; })[0];
        if (!pick) { d = null; return; }
        d.on = pick.el; d.vertical = vertical;
        d.top = pick.el.scrollTop; d.left = pick.el.scrollLeft;
        doc.documentElement.classList.add('demo-drag');
        var sel = win.getSelection && win.getSelection(); if (sel) sel.removeAllRanges();
      }
      e.preventDefault();
      var now = performance.now(), dt = Math.max(1, now - d.t);
      var step = d.vertical ? e.clientY - d.last : e.clientX - d.lastX;
      d.v = Math.max(-3, Math.min(3, 0.8 * (step / dt) + 0.2 * d.v)); // px per ms, capped d.t = now; d.last = e.clientY; d.lastX = e.clientX;
      if (d.vertical) d.on.scrollTop = d.top - dy; else d.on.scrollLeft = d.left - dx;
    }, true);

    function end() {
      if (!d) return;
      if (d.on) {
        eatClick = true; setTimeout(function () { eatClick = false; }, 0);
        doc.documentElement.classList.remove('demo-drag');
        var el = d.on, vertical = d.vertical, v = performance.now() - d.t > 80 ? 0 : d.v * 16;
        (function glide() {
          if (Math.abs(v) < 0.5) return;
          if (vertical) el.scrollTop -= v; else el.scrollLeft -= v;
          v *= 0.94; fling = requestAnimationFrame(glide);
        })();
      }
      d = null;
    }
    doc.addEventListener('mouseup', end, true);
    win.addEventListener('blur', end);
    doc.addEventListener('click', function (e) { if (eatClick) { e.preventDefault(); e.stopPropagation(); eatClick = false; } }, true);
  }

  // The Condition menu. The app sends its own list and names once it loads (App.web.tsx); picking one reloads the
  // app with that condition on and a history made for it. Nothing is kept: a reload of this page starts at none.
  function wireConditions(frame) {
    var sel = document.getElementById('condition'), filled = false;
    window.addEventListener('message', function (e) {
      if (e.origin !== location.origin || e.source !== frame.contentWindow || !e.data || e.data.type !== 'surfacing-demo') return;
      if (!filled) {
        filled = true;
        (e.data.conditions || []).forEach(function (g) {
          var og = document.createElement('optgroup'); og.label = g.group;
          g.items.forEach(function (c) { var o = document.createElement('option'); o.value = c.id; o.textContent = c.name; og.appendChild(o); });
          sel.appendChild(og);
        });
      }
      sel.value = e.data.current || '';
      sel.disabled = false;
    });
    sel.addEventListener('change', function () {
      sel.disabled = true; // until the app is back
      frame.src = 'app/' + (sel.value ? '?condition=' + encodeURIComponent(sel.value) : '');
      var url = new URL(location.href);
      if (sel.value) url.searchParams.set('condition', sel.value); else url.searchParams.delete('condition');
      history.replaceState(null, '', url);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.getElementById('fit').style.visibility = 'hidden';
    fit(); clock();
    window.addEventListener('resize', fit);
    setInterval(clock, 15000);
    var frame = document.getElementById('app');
    // ?condition=ptsd on this page opens the app on it (a link can point straight at one condition)
    var start = new URLSearchParams(location.search).get('condition');
    if (start && /^[a-z0-9_]+$/.test(start)) frame.src = 'app/?condition=' + start;
    wireConditions(frame);
    frame.addEventListener('load', function () { wireTouch(frame); });
    if (frame.contentDocument && frame.contentDocument.readyState === 'complete' && frame.contentDocument.head) wireTouch(frame);
  });
})();
