/* afloppaguy portfolio: page switching, live Roblox numbers, clock, theme, music */
(function () {
  'use strict';

  var TIMEZONE = 'Europe/Stockholm';
  // To play your own track, put it in assets/ and set MUSIC_FILE, e.g. 'assets/music.mp3'.
  var MUSIC_FILE = null;
  var MUSIC_TITLE = 'Egg Hunt (lofi loop)';
  var REFRESH_MS = 60000;
  var PROXY = 'https://games.roproxy.com'; // mirror of games.roblox.com that browsers are allowed to call

  // Universe IDs of every game on the site. The page already shows snapshot numbers; these get replaced live.
  var UNIVERSES = [10763764817, 10263732883, 10776390140, 10778265959, 10772719442, 10776865672, 10780794209];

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
      var imgs = ids.map(function (id) { return '<img src="assets/games/' + id + '.webp" alt="" loading="lazy" width="320" height="180">'; }).join('');
      var row = document.createElement('div');
      row.className = 'wall__row';
      row.innerHTML = imgs + imgs; // two copies so the drift loops without a seam
      wall.appendChild(row);
    }
  }

  // ---------- page switching ----------
  var TITLES = { home: 1, work: 1, about: 1, contact: 1 }; // valid page names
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
    var name = (location.hash || '#home').slice(1);
    if (!TITLES[name]) name = 'home';
    $$('.view').forEach(function (v) { v.hidden = v.dataset.view !== name; });
    $$('.nav a').forEach(function (a) {
      if (a.getAttribute('href') === '#' + name) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.title = 'afloppaguy';
    window.scrollTo(0, 0);
  }

  // ---------- clock ----------
  var fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: TIMEZONE });
  function tick() {
    var t = fmt.format(new Date());
    $('#clock').textContent = t;
    $$('[data-clock]').forEach(function (el) { el.textContent = t; });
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

  // ---------- music ----------
  // With no MUSIC_FILE, a short lofi loop is played with the Web Audio API, so there's no file to license.
  var Music = (function () {
    var ctx, master, bus, audioEl, timer, playing = false, step = 0, nextTime = 0, vol = 0.35;
    var STEP = 60 / 80 / 4;
    var CHORDS = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]]; // Fmaj7 Em7 Dm7 Cmaj7
    var BASS = [41, 40, 38, 36];
    var MELODY = [
      [72, 0, 0, 69, 0, 0, 67, 0, 69, 0, 0, 0, 64, 0, 0, 0],
      [71, 0, 0, 67, 0, 64, 0, 0, 62, 0, 0, 0, 0, 0, 64, 0],
      [69, 0, 0, 65, 0, 0, 64, 0, 62, 0, 60, 0, 0, 0, 0, 0],
      [67, 0, 64, 0, 0, 60, 0, 0, 62, 0, 0, 64, 0, 0, 0, 0]
    ];
    function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

    function init() {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = vol * 0.6;
      bus = ctx.createBiquadFilter();
      bus.type = 'lowpass'; bus.frequency.value = 2400;
      var conv = ctx.createConvolver(), len = ctx.sampleRate * 2, buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (var c = 0; c < 2; c++) {
        var d = buf.getChannelData(c);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      }
      conv.buffer = buf;
      var wet = ctx.createGain(); wet.gain.value = 0.28;
      bus.connect(master); bus.connect(conv); conv.connect(wet); wet.connect(master);
      master.connect(ctx.destination);
    }
    function note(freq, t, dur, type, gain) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = freq; o.detune.value = (Math.random() - 0.5) * 8;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
    }
    function noise(t, dur, freq, gain, type) {
      var len = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = b; f.type = type; f.frequency.value = freq;
      g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(bus); s.start(t);
    }
    function kick(t) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
      g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.4);
    }
    function schedule() {
      while (nextTime < ctx.currentTime + 0.15) {
        var bar = Math.floor(step / 16) % 4, s = step % 16, t = nextTime + ((s % 2) ? STEP * 0.18 : 0);
        if (s === 0 || s === 10) CHORDS[bar].forEach(function (m) { note(hz(m), t, 1.8, 'triangle', 0.045); note(hz(m + 12), t, 1.2, 'sine', 0.018); });
        if (s === 0 || s === 8) note(hz(BASS[bar] - 12), t, 0.9, 'sine', 0.22);
        if (MELODY[bar][s] && Math.floor(step / 64) % 2 === 1) note(hz(MELODY[bar][s]), t, 0.9, 'square', 0.022);
        if (s === 0 || s === 7 || s === 10) kick(t);
        if (s === 4 || s === 12) noise(t, 0.18, 1800, 0.12, 'bandpass');
        if (s % 2 === 0) noise(t, 0.05, 7000, s % 4 === 2 ? 0.05 : 0.03, 'highpass');
        nextTime += STEP; step++;
      }
    }
    return {
      start: function () {
        if (MUSIC_FILE) {
          if (!audioEl) { audioEl = new Audio(MUSIC_FILE); audioEl.loop = true; }
          audioEl.volume = vol; audioEl.play();
        } else {
          if (!ctx) init();
          ctx.resume();
          nextTime = ctx.currentTime + 0.05;
          timer = setInterval(schedule, 25);
        }
        playing = true;
      },
      stop: function () {
        if (audioEl) audioEl.pause();
        if (ctx) { clearInterval(timer); ctx.suspend(); }
        playing = false;
      },
      setVolume: function (v) {
        vol = v;
        if (audioEl) audioEl.volume = v;
        if (master) master.gain.setTargetAtTime(v * 0.6, ctx.currentTime, 0.05);
      },
      isPlaying: function () { return playing; }
    };
  })();

  var ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
  var ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5Z"/></svg>';
  function toggleMusic() {
    if (Music.isPlaying()) Music.stop(); else Music.start();
    var on = Music.isPlaying(), label = on ? 'Pause music' : 'Play music';
    $('#musicBtn').setAttribute('aria-pressed', String(on));
    $('#musicBtn').setAttribute('aria-label', label);
    $('#player').hidden = false;
    $('#playerToggle').innerHTML = on ? ICON_PAUSE : ICON_PLAY;
    $('#playerToggle').setAttribute('aria-label', label);
  }

  // ---------- start ----------
  document.addEventListener('DOMContentLoaded', function () {
    $('#trackTitle').textContent = MUSIC_TITLE;
    $('#year').textContent = new Date().getFullYear();
    buildWall();
    curtain = $('#curtain');
    route();
    window.addEventListener('hashchange', transitionTo);
    var fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    Promise.all([fontsReady, new Promise(function (r) { setTimeout(r, reduceMotion ? 0 : 450); })]).then(reveal);
    refreshNumbers();
    setInterval(refreshNumbers, REFRESH_MS);
    tick(); setInterval(tick, 10000);
    syncThemeLabel();

    $('#themeBtn').addEventListener('click', toggleTheme);
    $('#musicBtn').addEventListener('click', toggleMusic);
    $('#playerToggle').addEventListener('click', toggleMusic);
    $('#volume').addEventListener('input', function (e) { Music.setVolume(e.target.value / 100); });
    $$('[data-copy]').forEach(function (b) { b.addEventListener('click', function () { copy(b.dataset.copy); }); });

    var top = $('.top');
    window.addEventListener('scroll', function () { top.classList.toggle('is-scrolled', window.scrollY > 8); }, { passive: true });
  });
})();
