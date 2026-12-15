/* afloppaguy portfolio: page switching, live Roblox numbers, clock, theme */
(function () {
  'use strict';

  var TIMEZONE = 'Europe/Stockholm';
  var REFRESH_MS = 60000;
  var PROXY = 'https://games.roproxy.com'; // mirror of games.roblox.com that browsers are allowed to call

  // Universe IDs of every game on the site. The page already shows snapshot numbers; these get replaced live.
  var UNIVERSES = [10763764817, 10263732883, 10776390140, 10778265959, 10772719442, 10776865672, 10780794209, 10787601993];

  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  function compact(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'K';
    return String(n);
  }
  function full(n) { return n.toLocaleString('en-US'); }

  // ---------- live numbers ----------
  function metaText(playing, visits) {
    var parts = [];
    if (playing > 0) parts.push(full(playing) + ' playing now');
    if (visits >= 5000) parts.push(compact(visits) + ' visits');
    return parts.join(', ');
  }

  function countTo(el, to) {
    var from = Number(el.dataset.value || String(el.textContent).replace(/\D/g, '')) || 0;
    el.dataset.value = to;
    if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = full(to); return; }
    var start = performance.now(), dur = 900;
    (function step(now) {
      var t = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - t, 3);
      el.textContent = full(Math.round(from + (to - from) * e));
      if (t < 1) requestAnimationFrame(step);
    })(start);
  }

  function refreshNumbers() {
    fetch(PROXY + '/v1/games?universeIds=' + UNIVERSES.join(','))
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (res) {
        var visits = 0, playing = 0, stats = {};
        (res.data || []).forEach(function (g) {
          visits += g.visits; playing += g.playing;
          stats[g.id] = g;
          $$('[data-meta="' + g.id + '"]').forEach(function (el) { el.textContent = metaText(g.playing, g.visits); });
        });
        if (!visits) return;
        sortGrids(stats);
        $$('[data-total="visits"]').forEach(function (el) { countTo(el, visits); });
        $$('[data-total="playing"]').forEach(function (el) { countTo(el, playing); });
      })
      .catch(function () { /* the snapshot numbers already on the page stay */ });
  }

  // Puts the games with the most players right now first (ties go to the one with more visits).
  function sortGrids(stats) {
    $$('[data-sort]').forEach(function (grid) {
      var cards = Array.prototype.slice.call(grid.children);
      cards.sort(function (a, b) {
        var ga = stats[a.dataset.game] || { playing: 0, visits: 0 };
        var gb = stats[b.dataset.game] || { playing: 0, visits: 0 };
        return (gb.playing - ga.playing) || (gb.visits - ga.visits);
      });
      cards.forEach(function (c) { grid.appendChild(c); });
    });
  }

  // ---------- hero thumbnail wall ----------
  function buildWall() {
    var wall = $('#wall');
    if (!wall) return;
    for (var r = 0; r < 8; r++) {
      var shift = (r * 3) % UNIVERSES.length;
      var ids = UNIVERSES.slice(shift).concat(UNIVERSES.slice(0, shift));
      var imgs = ids.map(function (id) { return '<img src="/assets/games/' + id + '.webp?v=2" alt="" loading="lazy" width="320" height="180">'; }).join('');
      var row = document.createElement('div');
      row.className = 'wall__row';
      row.innerHTML = imgs + imgs; // two copies so the drift loops without a seam
      wall.appendChild(row);
    }
  }

  // ---------- page switching ----------
  var PAGES = { '/': 'home', '/work': 'work', '/about': 'about', '/contact': 'contact' };
  function pageFromPath(path) { return PAGES[path.replace(/\.html$/, '').replace(/\/+$/, '') || '/'] || 'home'; }
  // Blue curtain that wipes over the page on load and between pages.
  var curtain, busy = false;
  var reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function reveal() {
    curtain.classList.remove('is-covering');
    curtain.classList.add('is-out');
    setTimeout(function () { curtain.classList.remove('is-in', 'is-out'); busy = false; }, 520);
  }
  function transitionTo() {
    if (reduceMotion || busy) { route(); return; }
    busy = true;
    curtain.classList.remove('is-out');
    curtain.classList.add('is-in');
    void curtain.offsetWidth; // start the slide from below
    curtain.classList.add('is-covering');
    setTimeout(function () { route(); reveal(); }, 520);
  }

  function route() {
    var name = pageFromPath(location.pathname);
    $$('.view').forEach(function (v) { v.hidden = v.dataset.view !== name; });
    $$('.nav a').forEach(function (a) {
      if (pageFromPath(a.getAttribute('href')) === name && a.getAttribute('href') !== '/') a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.title = 'afloppaguy';
    window.scrollTo(0, 0);
    updateTopButton();
  }

  // "Back to top" only shows when there is somewhere to scroll back up from; otherwise the Lapis logo shows.
  function updateTopButton() {
    var canScroll = document.documentElement.scrollHeight > window.innerHeight + 80;
    $$('[data-top]').forEach(function (b) { b.hidden = !canScroll; });
    $$('[data-lapis]').forEach(function (l) { l.hidden = canScroll; }); // the Lapis logo takes its place on short pages
  }

  // ---------- clock ----------
  var fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: TIMEZONE });
  function tick() {
    var t = fmt.format(new Date());
    $('#clock').textContent = t;
    $$('[data-clock]').forEach(function (el) { el.textContent = t; });
    // Point the clock icon's hands at the same local time.
    var parts = t.split(':'), hr = Number(parts[0]), min = Number(parts[1]);
    $$('[data-hand="h"]').forEach(function (el) { el.setAttribute('transform', 'rotate(' + ((hr % 12) * 30 + min * 0.5) + ' 24 24)'); });
    $$('[data-hand="m"]').forEach(function (el) { el.setAttribute('transform', 'rotate(' + (min * 6) + ' 24 24)'); });
  }

  // ---------- theme ----------
  function syncThemeLabel() {
    var dark = document.documentElement.dataset.theme === 'dark';
    $('#themeBtn').setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  }
  function toggleTheme() {
    var t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
    localStorage.setItem('theme', t);
    syncThemeLabel();
  }

  // ---------- copy ----------
  var toastTimer;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 1800);
  }
  function copy(text) {
    var ok = function () { toast('Copied ' + text); };
    var fail = function () { toast('Couldn\'t copy. The username is ' + text); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(ok, fail);
    else fail();
  }

  // ---------- start ----------
  document.addEventListener('DOMContentLoaded', function () {
    $('#year').textContent = new Date().getFullYear();
    buildWall();
    curtain = $('#curtain');
    // Old links like afloppaguy.com/#contact still work: they move to afloppaguy.com/contact.
    var old = location.hash.slice(1);
    if (old && (old === 'home' || PAGES['/' + old])) history.replaceState(null, '', old === 'home' ? '/' : '/' + old);
    route();
    window.addEventListener('popstate', transitionTo);
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="/"]');
      if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      var path = a.getAttribute('href');
      if (!PAGES[path.replace(/\/+$/, '') || '/']) return;
      e.preventDefault();
      if (pageFromPath(path) === pageFromPath(location.pathname)) { window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); return; }
      history.pushState(null, '', path);
      transitionTo();
    });
    var fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    Promise.all([fontsReady, new Promise(function (r) { setTimeout(r, reduceMotion ? 0 : 450); })]).then(reveal);
    refreshNumbers();
    setInterval(refreshNumbers, REFRESH_MS);
    tick(); setInterval(tick, 10000);
    syncThemeLabel();

    $('#themeBtn').addEventListener('click', toggleTheme);
    $$('[data-top]').forEach(function (b) { b.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); }); });
    $$('[data-copy]').forEach(function (b) { b.addEventListener('click', function () { copy(b.dataset.copy); }); });

    updateTopButton();
    window.addEventListener('resize', updateTopButton);
    if ('ResizeObserver' in window) new ResizeObserver(updateTopButton).observe(document.body);
    var top = $('.top');
    window.addEventListener('scroll', function () { top.classList.toggle('is-scrolled', window.scrollY > 8); }, { passive: true });
  });
})();
