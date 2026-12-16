(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* Reading progress + process line fill */
  function initScroll() {
    var bar = $('.progress'), steps = $('#steps'), items = $$('.step'), ticking = false;
    // browsers with scroll-driven animations draw the reading bar in CSS alone
    var cssBar = !!(window.CSS && CSS.supports && CSS.supports('animation-timeline: scroll()'));
    function update() {
      ticking = false;
      var h = document.documentElement, max = h.scrollHeight - h.clientHeight;
      if (bar && !cssBar) bar.style.setProperty('--p', max > 0 ? (h.scrollTop / max).toFixed(4) : 0);
      // the sunrise world moves its sun and sky with the page; other worlds skip this work
      if (!reduce && h.getAttribute('data-theme') === 'solar') h.style.setProperty('--scroll', max > 0 ? Math.min(1, h.scrollTop / max).toFixed(3) : 0);
      if (steps && !reduce) {
        var r = steps.getBoundingClientRect(), vh = window.innerHeight;
        var f = Math.max(0, Math.min(1, (vh * 0.65 - r.top) / r.height));
        steps.style.setProperty('--fill', f.toFixed(4));
        items.forEach(function (it, i) { it.classList.toggle('lit', f >= i / items.length + 0.02); });
      } else if (steps) {
        items.forEach(function (it) { it.classList.add('lit'); });
      }
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener('themechange', update);
    update();
  }

  /* Mobile menu + active link */
  function initNav() {
    var btn = $('#menu-btn'), list = $('#nav-links');
    function setOpen(v) {
      btn.setAttribute('aria-expanded', String(v));
      btn.setAttribute('aria-label', v ? 'Close menu' : 'Open menu');
      list.classList.toggle('open', v);
    }
    function isOpen() { return btn.getAttribute('aria-expanded') === 'true'; }
    btn.addEventListener('click', function () { setOpen(!isOpen()); });
    list.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
    // Escape closes the menu and puts focus back on the button that opened it
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen()) { setOpen(false); btn.focus(); } });
    document.addEventListener('click', function (e) { if (isOpen() && !e.target.closest('.nav-bar')) setOpen(false); });
    // growing the window past the menu breakpoint must not leave a stale "open" state behind
    var wide = window.matchMedia('(min-width: 1101px)');
    var onWide = function () { if (wide.matches) setOpen(false); };
    if (wide.addEventListener) wide.addEventListener('change', onWide); else wide.addListener(onWide);
    if (!('IntersectionObserver' in window)) return;
    var links = $$('#nav-links a');
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        if (e.isIntersecting) links.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(function (s) { io.observe(s); });
  }

  /* Count a number up; the HTML already holds the final value */
  function countUp(el) {
    if (el.dataset.done) return;
    el.dataset.done = '1';
    var to = parseFloat(el.dataset.count), dec = (el.dataset.count.split('.')[1] || '').length;
    if (reduce) return;
    var start = null;
    function step(t) {
      if (start === null) start = t;
      var k = Math.min(1, (t - start) / 1400), e = 1 - Math.pow(1 - k, 3);
      el.textContent = (to * e).toFixed(dec);
      if (k < 1) requestAnimationFrame(step); else el.textContent = el.dataset.count;
    }
    requestAnimationFrame(step);
  }

  /* Reveal on scroll */
  function initReveal() {
    var items = $$('.reveal');
    function show(el) {
      el.classList.add('in');
      $$('[data-count]', el).forEach(countUp);
      // the stagger delay is only for the entrance; clear it so later hover effects are not delayed
      if (el.style.transitionDelay) setTimeout(function () { el.style.transitionDelay = ''; }, 1200);
    }
    if (reduce || !('IntersectionObserver' in window)) { items.forEach(show); return; }
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    items.forEach(function (el) {
      var sibs = $$(':scope > .reveal', el.parentElement), i = sibs.indexOf(el);
      if (i > 0) el.style.transitionDelay = Math.min(i, 6) * 80 + 'ms';
      io.observe(el);
    });
  }

  /* Arrow-key movement shared by every tab list on the page */
  function tabKeys(tabs, select) {
    tabs.forEach(function (t, i) {
      t.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = tabs[(i + 1) % tabs.length];
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === 'Home') n = tabs[0];
        else if (e.key === 'End') n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); select(n, true); }
      });
    });
  }

  /* SAP flows: tabs, a walk along the document chain, click to pin a document */
  function initFlows() {
    var tabs = $$('#flows [role="tab"]');
    if (!tabs.length) return;
    var timer = null, pos = 0, pinned = false;
    function current() { return document.getElementById($('#flows [aria-selected="true"]').getAttribute('aria-controls')); }
    function walk() {
      clearInterval(timer);
      if (reduce || pinned) return;
      var docs = $$('.doc', current());
      pos = 0;
      function tick() {
        docs.forEach(function (d, i) { d.classList.toggle('on', i === pos); });
        pos = (pos + 1) % docs.length;
      }
      tick();
      timer = setInterval(tick, 1600);
    }
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab, panel = document.getElementById(t.getAttribute('aria-controls'));
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        panel.hidden = !on;
        if (on) { panel.classList.remove('enter'); void panel.offsetWidth; panel.classList.add('enter'); }
      });
      if (focus) tab.focus();
      pinned = false;
      $$('.doc').forEach(function (d) { d.setAttribute('aria-pressed', 'false'); d.classList.remove('on'); });
      walk();
    }
    tabs.forEach(function (t) { t.addEventListener('click', function () { select(t); }); });
    tabKeys(tabs, select);
    $$('.doc').forEach(function (d) {
      d.addEventListener('click', function () {
        var was = d.getAttribute('aria-pressed') === 'true';
        $$('.doc', d.closest('.flow-panel')).forEach(function (x) { x.setAttribute('aria-pressed', 'false'); x.classList.remove('on'); });
        clearInterval(timer);
        pinned = !was;
        if (pinned) d.setAttribute('aria-pressed', 'true'); else walk();
      });
    });
    select(tabs[0]);
    // only animate while the section is on screen
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) walk(); else clearInterval(timer);
      }).observe($('#flows'));
    }
  }

  /* Ask me like a client: one request at a time */
  function initAsks() {
    var tabs = $$('#asks [role="tab"]');
    if (!tabs.length) return;
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab, panel = document.getElementById(t.getAttribute('aria-controls'));
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        panel.hidden = !on;
        if (on && !reduce) { panel.classList.remove('enter'); void panel.offsetWidth; panel.classList.add('enter'); }
      });
      if (focus) { tab.focus(); tab.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    }
    tabs.forEach(function (t) { t.addEventListener('click', function () { select(t); }); });
    tabKeys(tabs, select);
    // start on the first request, without the entrance animation
    tabs.forEach(function (t, i) {
      t.setAttribute('aria-selected', String(i === 0));
      t.tabIndex = i === 0 ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = i !== 0;
    });
  }

  /* Colour themes. The choice is remembered; "auto" follows the device.
     Switching wipes the new colours in from the palette button, and the
     tab icon and browser bar repaint in the same palette. */
  function initTheme() {
    var btn = $('#theme-btn'), pop = $('#theme-pop'), root = document.documentElement;
    if (!btn || !pop) return;
    var radios = $$('input[name="theme"]', pop), meta = $('meta[name="theme-color"]'), icon = $('link[rel="icon"]');
    var dark = window.matchMedia('(prefers-color-scheme: dark)');
    function saved() { try { var t = localStorage.getItem('theme'); return { chalk: 'dark', white: 'light' }[t] || t || 'auto'; } catch (e) { return 'auto'; } }
    function resolve(choice) { return choice === 'auto' ? (dark.matches ? 'dark' : 'light') : choice; }
    function tokens() {
      var cs = getComputedStyle(root), g = function (n) { return cs.getPropertyValue(n).trim(); };
      return { paper: g('--paper'), ink: g('--fixed-ink'), yellow: g('--yellow'), coral: g('--coral'), teal: g('--teal') };
    }
    function repaint(choice) {
      radios.forEach(function (r) { r.checked = r.value === choice; });
      var c = tokens();
      if (meta) meta.setAttribute('content', c.paper);
      if (icon) {
        var svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='8' fill='" + c.yellow + "'/><path d='M7 20c4 0 4-8 9-8s5 8 9 8' fill='none' stroke='" + c.ink + "' stroke-width='3' stroke-linecap='round'/><circle cx='7' cy='20' r='2.6' fill='" + c.coral + "'/><circle cx='25' cy='20' r='2.6' fill='" + c.teal + "'/></svg>";
        icon.href = 'data:image/svg+xml,' + encodeURIComponent(svg);
      }
      btn.setAttribute('aria-label', 'Change colour theme, now ' + (radios.filter(function (r) { return r.checked; })[0] || {}).value);
    }
    function apply(choice) {
      root.setAttribute('data-theme', resolve(choice));
      try { localStorage.setItem('theme', choice); } catch (e) {}
      repaint(choice);
      window.dispatchEvent(new Event('themechange'));
    }
    // each world has its own typefaces: fetch them first so the wipe reveals the right letters
    var FACE = { solar: '700 1em Fraunces', midnight: '700 1em "Space Grotesk"', blossom: '400 1em "DM Serif Display"' };
    function fontsFor(name, go) {
      var l = window.loadThemeFonts && window.loadThemeFonts(name), done = false;
      function fin() { if (!done) { done = true; go(); } }
      if (!l || !FACE[name] || !document.fonts || !document.fonts.load) { fin(); return; }
      setTimeout(fin, 900);
      var ask = function () { document.fonts.load(FACE[name]).then(fin, fin); };
      if (l.sheet) ask(); else { l.addEventListener('load', ask); l.addEventListener('error', fin); }
    }
    function change(choice) {
      if (resolve(choice) === root.getAttribute('data-theme')) { apply(choice); return; }
      fontsFor(resolve(choice), function () { wipe(choice); });
    }
    function wipe(choice) {
      if (!document.startViewTransition || reduce) { apply(choice); return; }
      var r = btn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      var end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      root.classList.add('theming');
      var vt = document.startViewTransition(function () { apply(choice); });
      vt.ready.then(function () {
        root.animate({ clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + end + 'px at ' + x + 'px ' + y + 'px)'] },
          { duration: 700, easing: 'cubic-bezier(.22,1,.36,1)', pseudoElement: '::view-transition-new(root)' });
      }).catch(function () {});
      vt.finished.then(function () { root.classList.remove('theming'); }, function () { root.classList.remove('theming'); });
    }
    radios.forEach(function (r) { r.addEventListener('change', function () { if (r.checked) change(r.value); }); });
    $('.theme-form', pop).addEventListener('submit', function (e) { e.preventDefault(); });
    var onSystem = function () { if (saved() === 'auto') apply('auto'); };
    if (dark.addEventListener) dark.addEventListener('change', onSystem); else if (dark.addListener) dark.addListener(onSystem);
    // without popover support, the button simply opens and closes the panel
    if (!HTMLElement.prototype.hasOwnProperty('popover')) {
      pop.hidden = true; pop.removeAttribute('popover'); pop.classList.add('no-popover');
      btn.addEventListener('click', function () { pop.hidden = !pop.hidden; });
    }
    // warm the other typefaces while the picker is open, so choosing feels instant
    pop.addEventListener('toggle', function (e) { if (e.newState === 'open') ['solar', 'midnight', 'blossom'].forEach(function (n) { if (window.loadThemeFonts) window.loadThemeFonts(n); }); });
    btn.addEventListener('click', function () { ['solar', 'midnight', 'blossom'].forEach(function (n) { if (window.loadThemeFonts) window.loadThemeFonts(n); }); });
    repaint(saved());
  }

  /* 1-minute summary. Buttons use invoker commands (command/commandfor), so supporting
     browsers open the dialog with no script at all; this fills the gap everywhere else */
  function initSummary() {
    var dlg = $('#summary');
    if (!dlg || typeof dlg.showModal !== 'function') return;
    var native = 'command' in HTMLButtonElement.prototype;
    if (!native) {
      $$('[data-open="summary"]').forEach(function (b) { b.addEventListener('click', function () { dlg.showModal(); }); });
      $$('[data-close="summary"]').forEach(function (b) { b.addEventListener('click', function () { dlg.close(); }); });
    }
    // closedby="any" lets supporting browsers close on a backdrop click; do it by hand elsewhere
    if (!('closedBy' in dlg)) {
      dlg.addEventListener('click', function (e) {
        if (e.target !== dlg) return;
        var r = dlg.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
      });
    }
    var pr = $('[data-print]', dlg);
    if (pr) pr.addEventListener('click', function () { window.print(); });
  }

  /* Copy email */
  function initCopy() {
    var btn = $('#copy-email');
    if (!btn) return;
    var label = btn.textContent;
    btn.addEventListener('click', function () {
      var email = btn.getAttribute('data-email');
      var status = $('#copy-status');
      function done() {
        btn.textContent = 'Copied';
        if (status) status.textContent = 'Email address copied';
        setTimeout(function () { btn.textContent = label; if (status) status.textContent = ''; }, 1800);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(email).then(done, function () { location.href = 'mailto:' + email; });
      else location.href = 'mailto:' + email;
    });
  }

  /* Pause control for the moving list (it also stops on hover) */
  function initMarquee() {
    var btn = $('.marquee-toggle');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var on = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', on ? 'Play the moving list' : 'Pause the moving list');
      btn.parentElement.classList.toggle('paused', on);
    });
  }

  var y = $('#year'); if (y) y.textContent = String(new Date().getFullYear());

  /* Moving graphics for each world, drawn on one light canvas:
     chalk dust, sunrise motes, stars with shooting stars, falling petals.
     Pauses when the tab is hidden, keeps counts low on phones, and is off for reduced motion. */
  function initFx() {
    var cv = $('#fx'), root = document.documentElement;
    if (!cv || reduce || !cv.getContext) return;
    var ctx = cv.getContext('2d'), W = 0, H = 0, parts = [], mode = '', col = {}, raf = 0, shoot = null, nextShoot = 0, small = false;
    var rnd = function (a, b) { return a + Math.random() * (b - a); };
    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = window.innerWidth; H = window.innerHeight; small = W < 700;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function colours() {
      var cs = getComputedStyle(root), g = function (n) { return cs.getPropertyValue(n).trim() || '#fff'; };
      col = { ink: g('--ink'), teal: g('--teal'), teal2: g('--teal-2'), coral: g('--coral'), yellow: g('--yellow'), lilac: g('--lilac') };
    }
    function make() {
      var k = small ? 0.55 : 1, i, n;
      parts = [];
      if (mode === 'dark') for (n = Math.round(46 * k), i = 0; i < n; i++) parts.push({ x: rnd(0, W), y: rnd(0, H), r: rnd(.6, 2), vy: rnd(.06, .26), ph: rnd(0, 6.3), a: rnd(.12, .42) });
      else if (mode === 'solar') for (n = Math.round(40 * k), i = 0; i < n; i++) parts.push({ x: rnd(0, W), y: rnd(0, H), r: rnd(1, 3.2), vy: -rnd(.15, .5), ph: rnd(0, 6.3), c: Math.random() < .6 ? 'yellow' : 'coral' });
      else if (mode === 'midnight') for (n = Math.round(150 * k), i = 0; i < n; i++) parts.push({ x: rnd(0, W), y: rnd(0, H), r: rnd(.4, 1.5), z: rnd(.15, 1), ph: rnd(0, 6.3), sp: rnd(.4, 1.6) });
      else if (mode === 'blossom') for (n = Math.round(24 * k), i = 0; i < n; i++) parts.push(petal(true));
      shoot = null; nextShoot = performance.now() + 2500;
    }
    function petal(anywhere) {
      return { x: rnd(0, W), y: anywhere ? rnd(-20, H) : rnd(-40, -10), s: rnd(5, 11), vy: rnd(.35, .9), vx: rnd(-.15, .3), ph: rnd(0, 6.3), rot: rnd(0, 6.3), vr: rnd(-.02, .02), c: ['coral', 'lilac', 'yellow', 'coral'][Math.floor(Math.random() * 4)] };
    }
    function frame(t) {
      raf = requestAnimationFrame(frame);
      ctx.clearRect(0, 0, W, H);
      var sy = window.pageYOffset || 0, i, p;
      if (mode === 'dark') {
        ctx.fillStyle = col.ink;
        for (i = 0; i < parts.length; i++) {
          p = parts[i]; p.y += p.vy; p.x += Math.sin(t / 2600 + p.ph) * .16;
          if (p.y > H + 4) { p.y = -4; p.x = rnd(0, W); }
          ctx.globalAlpha = p.a; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
        }
      } else if (mode === 'solar') {
        for (i = 0; i < parts.length; i++) {
          p = parts[i]; p.y += p.vy; p.x += Math.sin(t / 1900 + p.ph) * .3;
          if (p.y < -8) { p.y = H + 8; p.x = rnd(0, W); }
          var tw = .45 + .45 * Math.sin(t / 700 + p.ph);
          ctx.fillStyle = col[p.c];
          ctx.globalAlpha = tw * .22; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.2, 0, 6.283); ctx.fill();
          ctx.globalAlpha = tw; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
        }
      } else if (mode === 'midnight') {
        ctx.fillStyle = '#fff';
        for (i = 0; i < parts.length; i++) {
          p = parts[i];
          var y = ((p.y - sy * p.z * .12) % H + H) % H;
          ctx.globalAlpha = .35 + .65 * Math.abs(Math.sin(t / 1000 * p.sp + p.ph)) * p.z;
          ctx.beginPath(); ctx.arc(p.x, y, p.r, 0, 6.283); ctx.fill();
        }
        if (!shoot && t > nextShoot) shoot = { x: rnd(W * .3, W), y: rnd(0, H * .4), l: 0 };
        if (shoot) {
          shoot.l += .022; shoot.x -= 9; shoot.y += 4.6;
          var g = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x + 130, shoot.y - 66);
          g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.globalAlpha = Math.max(0, 1 - shoot.l); ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(shoot.x, shoot.y); ctx.lineTo(shoot.x + 130, shoot.y - 66); ctx.stroke();
          if (shoot.l >= 1) { shoot = null; nextShoot = t + rnd(4500, 9000); }
        }
      } else if (mode === 'blossom') {
        for (i = 0; i < parts.length; i++) {
          p = parts[i]; p.y += p.vy; p.x += p.vx + Math.sin(t / 1300 + p.ph) * .7; p.rot += p.vr;
          if (p.y > H + 20 || p.x > W + 30 || p.x < -30) parts[i] = p = petal(false);
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot + Math.sin(t / 900 + p.ph) * .5); ctx.scale(1, .55 + .45 * Math.abs(Math.sin(t / 1100 + p.ph)));
          ctx.globalAlpha = .8; ctx.fillStyle = col[p.c];
          ctx.beginPath(); ctx.moveTo(0, -p.s); ctx.bezierCurveTo(p.s * .9, -p.s * .6, p.s * .7, p.s * .7, 0, p.s); ctx.bezierCurveTo(-p.s * .7, p.s * .7, -p.s * .9, -p.s * .6, 0, -p.s); ctx.fill();
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
    }
    function start() {
      cancelAnimationFrame(raf); raf = 0;
      mode = { dark: 'dark', solar: 'solar', midnight: 'midnight', blossom: 'blossom' }[root.getAttribute('data-theme')] || '';
      ctx.clearRect(0, 0, W, H);
      if (!mode || document.hidden) return;
      colours(); make(); raf = requestAnimationFrame(frame);
    }
    size();
    var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { size(); start(); }, 150); });
    window.addEventListener('themechange', start);
    document.addEventListener('visibilitychange', start);
    start();
  }

  initScroll(); initNav(); initReveal(); initFlows(); initAsks(); initTheme(); initSummary(); initCopy(); initMarquee(); initFx();
})();
