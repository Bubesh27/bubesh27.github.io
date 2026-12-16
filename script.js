(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* Reading progress + process line fill */
  function initScroll() {
    var bar = $('.progress'), steps = $('#steps'), items = $$('.step'), ticking = false;
    function update() {
      ticking = false;
      var h = document.documentElement, max = h.scrollHeight - h.clientHeight;
      if (bar) bar.style.setProperty('--p', max > 0 ? (h.scrollTop / max).toFixed(4) : 0);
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
    var wide = window.matchMedia('(min-width: 921px)');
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
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t); });
      t.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = tabs[(i + 1) % tabs.length];
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === 'Home') n = tabs[0];
        else if (e.key === 'End') n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); select(n, true); }
      });
    });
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
  initScroll(); initNav(); initReveal(); initFlows(); initCopy(); initMarquee();
})();
