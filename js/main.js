/* xan — ce soir / hier
   une nuit qu’on vit, un trou noir, un lendemain qu’on reconstitue — et la boucle.
   tout ce que tu fais cette nuit est gardé (en mémoire, ici, nulle part ailleurs)
   pour te le rendre au réveil. */
(function () {
  'use strict';

  var GL = window.XGL, AU = window.XAU;
  var $ = function (s) { return document.querySelector(s); };
  var html = document.documentElement;
  var Q = new URLSearchParams(location.search);
  var FAST = Math.max(0.1, +Q.get('fast') || 1);
  var AT = Q.get('at') || '';
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var touch = matchMedia('(hover: none), (pointer: coarse)').matches;

  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var lerp = function (a, b, k) { return a + (b - a) * k; };
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  var hhmm = function (m) {
    m = ((Math.floor(m) % 1440) + 1440) % 1440;
    return String((m / 60) | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  };
  /* heures « de la nuit » : avant midi = le lendemain */
  var at = function (h, mi) { return (h < 12 ? 1440 : 0) + h * 60 + mi; };
  var NUM = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];
  var ORD = ['', 'premier', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième', 'septième', 'huitième', 'neuvième', 'dixième'];

  var els = {
    gate: $('#gate'), goSound: $('#go-sound'), goMute: $('#go-mute'),
    stage: $('#stage'), hud: $('#hud'), clock: $('#clock'), place: $('#place'),
    phrases: $('#phrases'), encore: $('#encore'), toast: $('#toast'),
    nphone: $('#nphone'), nin: $('#nphone-in'), hint: $('#hint'),
    morning: $('#morning'), tlTrack: $('#tl-track'), lockDate: $('#lock-date'), lockTime: $('#lock-time'),
    strip: $('#lock-strip'), count: $('#lock-count'), list: $('#lock-list'),
    thoughts: $('#thoughts'), say: $('#say'), blister: $('#blister'), blisterSvg: $('#blister-svg'),
    hold: $('#hold'), holdAbove: $('#hold-above'), holdBtn: $('#hold-btn'), holdFill: $('#hold-fill'),
    holdLabel: $('#hold-label'), holdAlt: $('#hold-alt'), holdSr: $('#hold-sr'),
    breath: $('#breath'), breathLabel: $('#breath-label'), breathDots: $('#breath-dots'),
    end: $('#end'), again: $('#again'), lightbox: $('#lightbox'), lbImg: $('#lightbox-img'), lbCap: $('#lightbox-cap'),
    snd: $('#snd')
  };

  /* ================= horloge de l’expérience ================= */
  var T = { now: 0, waits: [] };
  function wait(s) { return new Promise(function (res) { T.waits.push({ at: T.now + s, res: res }); }); }
  function until(fn, s) { return new Promise(function (res) { T.waits.push({ fn: fn, at: s == null ? Infinity : T.now + s, res: res }); }); }

  /* l’heure dans la nuit (minutes depuis minuit la veille) */
  var W = { min: 22 * 60 + 14, rate: 0, show: false, shown: -1 };

  /* ================= l’image ================= */
  var V = {
    warm: 1, wave: 3, anx: 0, bokeh: 0.4, focus: 0.3, trail: 0, smear: 0, drift: 0, beat: 0, flash: 0, fx: 0.5, fy: 0.5,
    water: 0, morning: 0, cold: 0, dawn: 0, sun: 0, tol: 0, light: 0, rain: 0, split: 0,
    ca: 0.001, dbl: 0, shake: 0, vig: 0.7, throbOut: 0, grain: 0.07, black: 1, white: 0, bloom: 0.3, day: 0
  };
  var VT = {}, VR = {};
  Object.keys(V).forEach(function (k) { VT[k] = V[k]; });
  function to(o, rate) { for (var k in o) { VT[k] = o[k]; VR[k] = rate || 1.5; } }
  function snap(o) { for (var k in o) { V[k] = VT[k] = o[k]; } }

  var PALHEX = {
    gate:   { bg: '#08070e', fog: '#16112a', c1: '#7a66a8', c2: '#3d4380', c3: '#c59ad0' },
    home:   { bg: '#1d0b13', fog: '#4a1a2c', c1: '#ffb08a', c2: '#ff79a3', c3: '#ffdcae' },
    bar:    { bg: '#180b05', fog: '#4f2a10', c1: '#ffb347', c2: '#ff8a3d', c3: '#ffe3a8' },
    club:   { bg: '#0f0518', fog: '#3c0f4e', c1: '#ff3fa8', c2: '#8a5bff', c3: '#ff8ae0' },
    street: { bg: '#090a13', fog: '#262131', c1: '#ff9a3c', c2: '#3cc8ff', c3: '#ffd08a' },
    flat:   { bg: '#051311', fog: '#10352a', c1: '#5effc6', c2: '#3a86ff', c3: '#c3ff8a' },
    bath:   { bg: '#010a0f', fog: '#06303a', c1: '#3fb4cf', c2: '#1d6a96', c3: '#9cebe2' },
    grey:   { bg: '#0d0d10', fog: '#27272d', c1: '#8b8891', c2: '#6d6b75', c3: '#b3afb9' }
  };
  function hex3(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }
  var PALS = {};
  Object.keys(PALHEX).forEach(function (n) {
    var p = PALHEX[n]; PALS[n] = { bg: hex3(p.bg), fog: hex3(p.fog), c1: hex3(p.c1), c2: hex3(p.c2), c3: hex3(p.c3) };
  });
  var PK = ['bg', 'fog', 'c1', 'c2', 'c3'];
  var Pc = { bg: [0, 0, 0], fog: [0, 0, 0], c1: [0, 0, 0], c2: [0, 0, 0], c3: [0, 0, 0] };
  var Pt = PALS.gate, palRate = 1;
  function palette(name, rate, now) {
    Pt = PALS[name] || PALS.bar; palRate = rate || 0.9;
    if (now) PK.forEach(function (k) { Pc[k] = Pt[k].slice(); });
    var h = PALHEX[name] || PALHEX.bar;
    html.style.setProperty('--p-bg', h.bg); html.style.setProperty('--p-c1', h.c1); html.style.setProperty('--p-c2', h.c2);
  }
  palette('gate', 1, true);

  /* le cœur : son et image battent ensemble */
  var H = { bpm: 0, vol: 0, ph: 0, amt: 0 };
  var beatPh = 0;

  /* le curseur : une lumière qui traîne */
  var M = { x: 0.5, y: 0.5, sx: 0.5, sy: 0.5, lag: 5, last: -99, idx: -1, lastNote: 0, px: 0, py: 0, pt: 0 };

  /* la nuit */
  var N = { on: false, paused: true, noClick: false, place: null, bag: [], lastFlash: 0, clicks: 0, dull: false };
  var D = { n: 1 };
  function newLog() {
    return { photos: [], said: [], keys: {}, typed: '', typedAt: 0, known: 0, taken: [], spans: [] };
  }
  var L = newLog();

  /* ================= lieux ================= */
  var BASE_FX = { bokeh: 1, focus: 0.14, trail: 0.88, smear: 0, drift: 1, rain: 0, water: 0, ca: 0.004, dbl: 0, bloom: 0.75, light: 1 };
  var PLACES = {
    home: {
      name: 'chez toi', pal: 'home', mood: 'rise', glow: 'rgba(255, 130, 150, .6)', lag: 5,
      fx: {},
      phrases: ['ah ouais', 'c’est fou', 'putain', 'tout est doux', 'je me sens bien', 'enfin', 'plus rien me serre']
    },
    bar: {
      name: 'le Comptoir', pal: 'bar', mood: 'bar', glow: 'rgba(255, 165, 70, .62)', lag: 4.5,
      fx: { drift: 0.8, ca: 0.005, dbl: 0.07, bloom: 0.8 },
      phrases: [
        { text: 't’es trop drôle toi' }, { text: 'je suis trop bien là' }, { text: 'on s’en fout' },
        { text: 'c’est ma tournée', key: 'tournee' }, { text: 'je vous adore' }, { text: 'encore un verre' },
        { text: 'j’ai plus peur de rien' }, { text: 'ça fait tellement de bien' }
      ]
    },
    club: {
      name: 'la Nuit', pal: 'club', mood: 'club', glow: 'rgba(255, 60, 190, .62)', lag: 4, beat: true,
      fx: { bokeh: 1.1, focus: 0.2, trail: 0.9, drift: 1.2, ca: 0.008, dbl: 0.18, bloom: 0.9 },
      phrases: [
        { text: 'LE MEILLEUR JOUR DE MA VIE', key: 'story', caps: true }, { text: 'je vous aime tous', key: 'famille' },
        { text: 'regardez-moi' }, { text: 'PLUS FORT', caps: true }, { text: 'on reste jusqu’au bout' },
        { text: 'rien peut m’arriver' }, { text: 'je suis libre' }, { text: 'ENCORE', caps: true }
      ]
    },
    street: {
      name: 'dehors', pal: 'street', mood: 'street', glow: 'rgba(255, 155, 60, .58)', lag: 3.2,
      fx: { bokeh: 0.9, focus: 0.25, drift: 0.9, rain: 1, ca: 0.01, dbl: 0.3, bloom: 0.7, light: 0.9 },
      phrases: ['on va où ?', 'je gère', 't’inquiète', 'j’appelle un taxi', 'il fait même pas froid', 'la nuit est à nous', 'je rentre à pied']
    },
    flat: {
      name: 'chez quelqu’un', pal: 'flat', mood: 'flat', glow: 'rgba(80, 255, 195, .5)', lag: 2.2, slur: true,
      fx: { bokeh: 0.8, focus: 0.05, trail: 0.92, smear: 0.12, drift: 1.4, ca: 0.014, dbl: 0.48, bloom: 0.6, light: 0.8 },
      phrases: ['c’est chez qui ici ?', 'je reste cinq minutes', 't’as de l’eau ?', 'j’ai dit quoi ?', 'je sens plus mes mains', 'ça tourne un peu', 'on se connaît ?']
    },
    bath: {
      name: 'la baignoire', pal: 'bath', mood: 'bath', glow: 'rgba(100, 225, 255, .5)', lag: 1.1, dull: true,
      fx: { bokeh: 0.38, focus: 0, trail: 0.84, smear: 0.28, drift: 1.6, water: 1, ca: 0.012, dbl: 0.55, bloom: 0.35, light: 0.5 },
      phrases: []
    },
    grey: {
      name: 'chez toi', pal: 'grey', mood: 'grey', glow: 'rgba(200, 200, 210, .3)', lag: 3, dim: true, noflash: true,
      fx: { bokeh: 0.5, focus: 0.4, trail: 0.5, drift: 0.3, ca: 0.003, dbl: 0.1, bloom: 0.2, light: 0.4 },
      phrases: ['…']
    }
  };
  var BAND = { home: '#ff9fb0', bar: '#f5a524', club: '#e8409a', street: '#f08a2c', flat: '#2fbf8a', bath: '#36b5e0', grey: '#9a98a2' };
  var BAR2 = ['ça va', 'un dernier', 'pourquoi pas', 'c’est cool', 'ouais', 'on s’en fout', 'encore'];
  var STREET2 = ['je gère', 'ça va aller', 't’inquiète', 'on rentre ?'];
  var AUTO1 = 'tu me manques. on peut se voir ? je suis pas loin';
  var AUTO2 = 'désolé·e pour hier';

  /* ================= petites choses à l’écran ================= */
  var lineTok = 0;
  function line(text, dur, o) {
    o = o || {};
    var el = els.say, tok = ++lineTok;
    el.className = 'say' + (o.cls ? ' ' + o.cls : '') + (o.low ? ' is-low' : '');
    if (o.html) el.innerHTML = text; else el.textContent = text;
    void el.offsetWidth;
    el.classList.add('is-on');
    return wait(dur).then(function () {
      if (o.keep || tok !== lineTok) return;
      el.classList.remove('is-on');
      return wait(1.0);
    });
  }
  function hideSay() { lineTok++; els.say.classList.remove('is-on'); }

  function hud(on, name) {
    W.show = on;
    els.hud.classList.toggle('is-on', !!on);
    if (name) els.place.textContent = name;
    if (on) { W.shown = -1; }
  }
  function hint(on) { els.hint.classList.toggle('is-on', !!on); }

  var placed = [];
  function thought(text) {
    var p = document.createElement('p');
    p.className = 'thought';
    p.textContent = text;
    els.thoughts.appendChild(p);
    var w = p.offsetWidth + 24, h = p.offsetHeight + 18, best = null;
    for (var n = 0; n < 60; n++) {
      var x = rnd(0.04, 0.96) * innerWidth - w / 2, y = rnd(0.08, 0.9) * innerHeight;
      x = clamp(x, 16, innerWidth - w - 8);
      var cx = x + w / 2, cy = y + h / 2;
      if (Math.abs(cx - innerWidth / 2) < innerWidth * 0.26 && Math.abs(cy - innerHeight / 2) < innerHeight * 0.13) continue;
      var hit = placed.some(function (r) { return x < r.x + r.w && x + w > r.x && y < r.y + r.h && y + h > r.y; });
      if (!hit) { best = { x: x, y: y, w: w, h: h }; break; }
      if (!best) best = { x: x, y: y, w: w, h: h };
    }
    placed.push(best);
    p.style.left = best.x + 'px'; p.style.top = best.y + 'px';
  }
  function clearThoughts() {
    placed = [];
    Array.prototype.forEach.call(els.thoughts.children, function (p) { p.classList.add('is-out'); });
    setTimeout(function () { els.thoughts.innerHTML = ''; }, 900);
  }

  function phraseEl(text, x, y, o) {
    o = o || {};
    var el = document.createElement('span');
    el.className = 'phrase' + (o.caps ? ' is-caps' : '') + (o.dim ? ' is-dim' : '');
    if (o.slur) {
      text.split(' ').forEach(function (w, wi) {
        if (wi) el.appendChild(document.createTextNode(' '));
        Array.prototype.forEach.call(w, function (ch) {
          var i = document.createElement('i');
          i.textContent = ch;
          i.style.setProperty('--d', rnd(1, 5).toFixed(1));
          i.style.setProperty('--r', rnd(-6, 6).toFixed(1));
          i.style.animationDelay = (-Math.random() * 1.4).toFixed(2) + 's';
          el.appendChild(i);
        });
      });
    } else el.textContent = text;
    var fs = clamp(innerWidth * (innerWidth < 760 ? 0.074 : 0.037), 26, 60);
    var w = Math.min(innerWidth * 0.82, text.length * fs * 0.5);
    el.style.left = clamp(x, w / 2 + 14, innerWidth - w / 2 - 14) + 'px';
    el.style.top = clamp(y, 70, innerHeight - 70) + 'px';
    els.phrases.appendChild(el);
    el.addEventListener('animationend', function (e) { if (e.target === el) el.remove(); });
    setTimeout(function () { el.remove(); }, 4000);
  }
  function clearPhrases() { els.phrases.innerHTML = ''; }

  /* ================= les photos ================= */
  var PW = 300, PH = 400;
  function develop(src, x, y, o) {
    var c = document.createElement('canvas'); c.width = PW; c.height = PH;
    var g = c.getContext('2d');
    var sw = src.width, sh = src.height;
    var cropH = sh * (o.ghost ? 0.8 : 0.6), cropW = Math.min(sw, cropH * 0.75);
    var cx = x / innerWidth * sw, cy = y / innerHeight * sh;
    var x0 = clamp(cx - cropW / 2, 0, Math.max(0, sw - cropW)), y0 = clamp(cy - cropH / 2, 0, Math.max(0, sh - cropH));
    g.fillStyle = '#000'; g.fillRect(0, 0, PW, PH);
    g.save();
    g.translate(PW / 2, PH / 2); g.rotate(rnd(-0.13, 0.13) * (o.ghost ? 2.4 : 1)); g.scale(1.2, 1.2); g.translate(-PW / 2, -PH / 2);
    g.drawImage(src, x0, y0, cropW, cropH, 0, 0, PW, PH);
    var n = o.ghost ? 5 : 2, dx = rnd(-7, 7), dy = rnd(-5, 5);
    g.globalAlpha = 0.3;
    for (var i = 1; i <= n; i++) g.drawImage(src, x0, y0, cropW, cropH, dx * i, dy * i, PW, PH);
    g.restore();
    g.globalAlpha = 1;
    finish(g, o);
    return c.toDataURL('image/jpeg', 0.8);
  }
  function finish(g, o) {
    if (o.flash) {
      g.globalCompositeOperation = 'screen';
      var rg = g.createRadialGradient(PW * 0.5, PH * 0.45, 0, PW * 0.5, PH * 0.45, PH * 0.62);
      rg.addColorStop(0, 'rgba(255, 248, 238, .72)'); rg.addColorStop(0.3, 'rgba(255, 236, 220, .26)'); rg.addColorStop(1, 'rgba(255, 236, 220, 0)');
      g.fillStyle = rg; g.fillRect(0, 0, PW, PH);
    }
    g.globalCompositeOperation = 'multiply';
    var vg = g.createRadialGradient(PW / 2, PH / 2, PH * 0.24, PW / 2, PH / 2, PH * 0.74);
    vg.addColorStop(0, '#ffffff'); vg.addColorStop(1, o.ghost ? '#191315' : '#4a3d44');
    g.fillStyle = vg; g.fillRect(0, 0, PW, PH);
    g.globalCompositeOperation = 'source-over';
    if (o.ghost && o.finger) {
      g.save();
      g.shadowColor = 'rgba(70, 30, 20, .95)'; g.shadowBlur = 50;
      g.fillStyle = 'rgba(45, 20, 15, .9)';
      g.beginPath(); g.ellipse(rnd(-10, 50), PH - rnd(10, 70), 80, 130, 0.55, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    var id = g.getImageData(0, 0, PW, PH), d = id.data, amt = o.ghost ? 34 : 22;
    for (var i = 0; i < d.length; i += 4) { var nn = (Math.random() - 0.5) * amt; d[i] += nn; d[i + 1] += nn; d[i + 2] += nn; }
    g.putImageData(id, 0, 0);
  }
  function fakePhoto(key, o) {
    var p = PALHEX[(PLACES[key] || PLACES.bar).pal];
    var c = document.createElement('canvas'); c.width = PW; c.height = PH;
    var g = c.getContext('2d');
    g.fillStyle = p.bg; g.fillRect(0, 0, PW, PH);
    g.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 16; i++) {
      var col = [p.c1, p.c2, p.c3][i % 3], x = rnd(0, PW), y = rnd(0, PH), r = rnd(18, 70);
      var rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, col + '99'); rg.addColorStop(0.75, col + '55'); rg.addColorStop(1, col + '00');
      g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.globalCompositeOperation = 'source-over';
    finish(g, o || {});
    return c.toDataURL('image/jpeg', 0.8);
  }
  function shoot(x, y, o) {
    return new Promise(function (res) {
      var t = W.min, key = N.place ? N.place.key : 'bar';
      var done = function (src) {
        var url = null;
        try { url = src ? develop(src, x, y, o) : null; } catch (e) { url = null; }
        if (!url) url = fakePhoto(key, o);
        var ph = { t: t, url: url, place: key, ghost: !!o.ghost };
        L.photos.push(ph);
        res(ph);
      };
      if (GL.ok) GL.capture(done); else done(null);
    });
  }
  function ghostShot(finger) {
    return shoot(innerWidth * rnd(0.3, 0.7), innerHeight * rnd(0.3, 0.7), { ghost: true, finger: !!finger });
  }

  /* ================= la nuit : gestes ================= */
  function noteIdx(x) { return Math.floor(clamp(x / innerWidth, 0, 0.999) * 10); }

  function onMove(e) {
    var now = performance.now();
    M.x = e.clientX / innerWidth; M.y = e.clientY / innerHeight; M.last = T.now;
    var dtm = Math.max(1, now - M.pt), dist = Math.hypot(e.clientX - M.px, e.clientY - M.py);
    var speed = dist / dtm;
    M.px = e.clientX; M.py = e.clientY; M.pt = now;
    if (!N.on || N.paused) return;
    var idx = noteIdx(e.clientX);
    if (idx !== M.idx && now - M.lastNote > 80 && speed > 0.08) {
      M.idx = idx; M.lastNote = now;
      AU.note(idx, clamp(speed / 2.2, 0.1, 1), M.x * 2 - 1);
    }
  }
  function nextPhrase() {
    var P = N.place;
    if (!P || !P.phrases || !P.phrases.length) return null;
    if (!N.bag.length) {
      N.bag = P.phrases.slice();
      for (var i = N.bag.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0; var tmp = N.bag[i]; N.bag[i] = N.bag[j]; N.bag[j] = tmp; }
    }
    var ph = N.bag.pop();
    return typeof ph === 'string' ? { text: ph } : ph;
  }
  function flashAt(x, y) {
    if (!N.on || N.paused || N.noClick) return;
    var now = performance.now();
    if (N.dull) {
      if (now - N.lastFlash < 300) return;
      N.lastFlash = now;
      AU.bubble();
      return;
    }
    if (now - N.lastFlash < 340) return;
    N.lastFlash = now;
    N.clicks++;
    var P = N.place || {};
    if (!P.noflash) {
      V.flash = reduced ? 0.3 : 0.7;
      V.fx = x / innerWidth; V.fy = y / innerHeight;
      AU.flash(noteIdx(x));
      shoot(x, y, { flash: true });
    } else AU.bubble();
    var ph = nextPhrase();
    if (ph) {
      phraseEl(ph.text, x, y - Math.min(70, innerHeight * 0.08), { caps: ph.caps, slur: P.slur, dim: P.dim || ph.dim });
      L.said.push({ t: W.min, text: ph.text, key: ph.key || '', place: P.key });
      if (ph.key && !L.keys[ph.key]) L.keys[ph.key] = W.min;
    }
    if (N.clicks >= 3) hint(false);
  }
  els.stage.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    if (e.target.closest('button, input, form, a')) return;
    flashAt(e.clientX, e.clientY);
  });
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('pointerdown', function (e) { M.x = e.clientX / innerWidth; M.y = e.clientY / innerHeight; M.last = T.now; }, { passive: true });

  function nightOn() { N.on = true; N.paused = false; html.classList.add('is-play'); }
  function nightOff() {
    spanEnd();
    N.on = false; N.paused = true;
    html.classList.remove('is-play');
    hud(false); hint(false); clearPhrases(); W.rate = 0;
  }
  function spanEnd() {
    var s = L.spans[L.spans.length - 1];
    if (s && s.open) { s.b = Math.max(s.a + 5, W.min); s.open = false; }
  }

  function enterPlace(key, from, toMin, dur, o) {
    o = o || {};
    var P = PLACES[key];
    N.place = Object.assign({ key: key }, P, o.phrases ? { phrases: o.phrases, dim: true } : {});
    N.bag = [];
    N.dull = !!P.dull;
    spanEnd();
    W.min = Math.max(W.min, from);
    L.spans.push({ key: key, a: W.min, b: W.min, open: true });
    W.rate = Math.max(0, (toMin - W.min) / dur);
    nightOn();
    var fx = Object.assign({}, BASE_FX, P.fx);
    if (o.cut) { palette(P.pal, 1, true); snap(fx); }
    else {
      palette(P.pal, o.palRate || 0.8);
      to(fx, 0.7);
      if (o.melt && !reduced) { V.smear = 0.55; VT.smear = fx.smear; VR.smear = 0.9; }
    }
    if (D.n > 1) { to({ tol: Math.min(0.85, (D.n - 1) * 0.42) }, 1); }
    M.lag = P.lag;
    AU.mood(P.mood);
    hud(true, P.name);
    html.style.setProperty('--glow', P.glow);
  }

  async function blackout(dur, toMin, sfx) {
    N.paused = true;
    spanEnd();
    snap({ black: 1, flash: 0 });
    hud(false); hint(false);
    AU.blackout(true);
    clearPhrases();
    W.rate = 0;
    (sfx || []).forEach(function (s) { wait(s[0]).then(function () { AU.sfx(s[1]); }); });
    await wait(dur);
    W.min = Math.max(W.min + 6, toMin);
  }
  function unblack() {
    AU.blackout(false);
    to({ black: 0 }, 3.2);
    els.hud.classList.remove('is-glitch'); void els.hud.offsetWidth; els.hud.classList.add('is-glitch');
    N.paused = false;
  }

  /* ================= gestes guidés ================= */
  function holdPill(o) {
    return new Promise(function (resolve) {
      els.holdAbove.textContent = o.above;
      els.holdLabel.textContent = o.label;
      els.holdSr.textContent = o.sr || 'maintenir pour prendre le comprimé';
      els.holdAlt.hidden = !o.alt;
      els.holdAlt.classList.remove('is-big');
      if (o.alt) els.holdAlt.textContent = o.alt;
      els.hold.hidden = false;
      els.hold.classList.remove('is-out');
      els.holdLabel.classList.remove('is-loud');
      var C = 351.86, p = 0, down = false, done = false, last = performance.now(), born = performance.now(), quick = 0, raf = 0;
      var paint = function () { els.holdFill.style.strokeDashoffset = String(C * (1 - p)); };
      paint();
      var tick = function (ts) {
        var dt = Math.min(0.05, Math.max(0, (ts - last) / 1000)); last = ts;
        p = down ? Math.min(1, p + dt * FAST / o.dur) : Math.max(0, p - dt * 1.8);
        paint();
        if (o.onProgress) o.onProgress(p);
        if (p >= 1) { end('take'); return; }
        if (!down && performance.now() - born > 15000) els.holdLabel.classList.add('is-loud');
        if (o.alt && !down && performance.now() - born > 22000) els.holdAlt.classList.add('is-big');
        raf = requestAnimationFrame(tick);
      };
      var start = function (e) {
        if (done) return;
        if (e && e.button) return;
        down = true;
        els.holdBtn.classList.add('is-down');
        if (e && e.pointerId != null) { try { els.holdBtn.setPointerCapture(e.pointerId); } catch (err) {} }
        if (e && e.cancelable) e.preventDefault();
      };
      var stop = function () {
        if (!down) return;
        down = false;
        els.holdBtn.classList.remove('is-down');
        if (p < 0.4) { quick++; if (quick >= 2) els.holdLabel.classList.add('is-loud'); }
      };
      var kd = function (e) {
        if ((e.key === ' ' || e.key === 'Enter') && document.activeElement === els.holdBtn) { e.preventDefault(); if (!e.repeat) start(); }
      };
      var ku = function (e) { if (e.key === ' ' || e.key === 'Enter') stop(); };
      var ctx = function (e) { e.preventDefault(); };
      var alt = function () { end('alt'); };
      els.holdBtn.addEventListener('pointerdown', start);
      els.holdBtn.addEventListener('pointerup', stop);
      els.holdBtn.addEventListener('pointercancel', stop);
      els.holdBtn.addEventListener('lostpointercapture', stop);
      els.holdBtn.addEventListener('contextmenu', ctx);
      els.holdAlt.addEventListener('click', alt);
      document.addEventListener('keydown', kd);
      document.addEventListener('keyup', ku);
      function end(r) {
        done = true;
        cancelAnimationFrame(raf);
        els.holdBtn.removeEventListener('pointerdown', start);
        els.holdBtn.removeEventListener('pointerup', stop);
        els.holdBtn.removeEventListener('pointercancel', stop);
        els.holdBtn.removeEventListener('lostpointercapture', stop);
        els.holdBtn.removeEventListener('contextmenu', ctx);
        els.holdAlt.removeEventListener('click', alt);
        document.removeEventListener('keydown', kd);
        document.removeEventListener('keyup', ku);
        els.holdBtn.classList.remove('is-down');
        els.hold.classList.add('is-out');
        els.holdBtn.blur();
        setTimeout(function () { els.hold.hidden = true; p = 0; paint(); }, 900);
        resolve(r);
      }
      raf = requestAnimationFrame(tick);
      setTimeout(function () { try { els.holdBtn.focus({ preventScroll: true }); } catch (e) {} }, 60);
    });
  }

  async function swallowFx(k) {
    AU.gulp();
    H.bpm = 0;
    await wait(0.45);
    AU.swallow(k);
    snap({ warm: 1, wave: 0 });
    to({ wave: 2.7 }, k < 1 ? 0.5 : 0.32);
    to({ anx: 0, shake: 0, grain: 0.05, vig: 0.45, focus: 0.12, bokeh: 1, trail: 0.88, drift: 1, light: 1, ca: 0.004, bloom: 0.75, cold: 0 }, 0.45);
  }

  async function encore(o) {
    o = o || {};
    var b = els.encore, taken = false;
    b.style.left = (touch ? 50 : rnd(60, 72)) + '%';
    b.style.top = (touch ? 66 : rnd(36, 60)) + '%';
    b.classList.toggle('is-big', !!o.big);
    b.classList.remove('is-out');
    b.hidden = false;
    var on = function (e) { e.stopPropagation(); taken = true; };
    b.addEventListener('click', on);
    await until(function () { return taken; }, o.window || 7);
    b.removeEventListener('click', on);
    var r = b.getBoundingClientRect();
    b.classList.add('is-out');
    if (taken) {
      L.known++;
      L.taken.push({ t: W.min });
      AU.gulp();
      wait(0.5).then(function () { AU.swallow(0.45); });
      to({ bokeh: VT.bokeh + 0.25, bloom: VT.bloom + 0.25, dbl: VT.dbl + 0.1 }, 0.6);
      phraseEl('ouais.', r.left + r.width / 2, r.top + r.height / 2 - 30, {});
    } else {
      phraseEl('plus tard.', r.left + r.width / 2, r.top + r.height / 2 - 30, { dim: true });
    }
    await wait(1);
    b.hidden = true;
    return taken;
  }

  async function toastSam() {
    var t = els.toast, clicked = false;
    t.classList.remove('is-out');
    t.hidden = false;
    AU.sfx('msg');
    var on = function (e) { e.stopPropagation(); clicked = true; };
    t.addEventListener('click', on);
    await until(function () { return clicked; }, 6.5);
    t.removeEventListener('click', on);
    t.classList.add('is-out');
    await wait(0.6);
    t.hidden = true;
  }

  function typoScript(text) {
    var out = [], i = 0, typos = 0;
    while (i < text.length) {
      var c = text[i];
      if (typos < 2 && i > 4 && i < text.length - 3 && /[a-zà-ü]/i.test(c) && /[a-zà-ü]/i.test(text[i + 1]) && Math.random() < 0.09) {
        out.push(text[i + 1], c, '~', '\b', '\b', c, text[i + 1]);
        i += 2; typos++;
        continue;
      }
      out.push(c); i++;
    }
    return out;
  }
  async function autotype(inp, text, stop) {
    var ops = typoScript(text);
    for (var k = 0; k < ops.length; k++) {
      if (stop()) return;
      var op = ops[k];
      if (op === '~') { await wait(0.45); continue; }
      if (op === '\b') inp.value = inp.value.slice(0, -1); else inp.value += op;
      AU.sfx('type');
      await wait(op === '\b' ? 0.08 : rnd(0.055, 0.16));
    }
  }
  async function phoneMoment(o) {
    o = o || {};
    var form = els.nphone, inp = els.nin;
    var typed = false, sent = false, lastIn = T.now;
    var prevRate = W.rate;
    W.rate = 0.25;
    N.paused = true;
    inp.value = '';
    inp.readOnly = !!o.auto;
    form.classList.remove('is-out', 'is-sent');
    form.hidden = false;
    var onIn = function () { typed = true; lastIn = T.now; AU.sfx('type'); };
    var onSub = function (e) { e.preventDefault(); sent = true; };
    inp.addEventListener('input', onIn);
    form.addEventListener('submit', onSub);
    if (!touch && !o.auto) setTimeout(function () { try { inp.focus({ preventScroll: true }); } catch (e) {} }, 500);
    var auto = o.text || AUTO1;
    if (!o.auto) await until(function () { return typed || sent; }, 7);
    if (!typed && !sent) { await autotype(inp, auto, function () { return typed || sent; }); if (!typed) lastIn = T.now; }
    if (!sent) {
      await until(function () {
        return sent || (inp.value.trim() && T.now - lastIn > (typed ? 7 : 1.1));
      }, typed ? 45 : 3);
    }
    var text = inp.value.trim() || auto;
    L.typed = text.slice(0, 140);
    L.typedAt = W.min;
    AU.sfx('send');
    form.classList.add('is-sent');
    inp.removeEventListener('input', onIn);
    form.removeEventListener('submit', onSub);
    inp.blur();
    await wait(0.5);
    form.classList.add('is-out');
    await wait(1.6);
    form.hidden = true;
    W.rate = prevRate;
    N.paused = false;
  }

  /* ================= le lendemain ================= */
  var ICONS = {
    msg: '<svg viewBox="0 0 24 24"><path d="M12 3.5c-5 0-9 3.3-9 7.4 0 2.3 1.3 4.4 3.3 5.8-.2 1.3-.9 2.6-1.9 3.5 2 0 3.8-.7 5.1-1.8.8.2 1.6.3 2.5.3 5 0 9-3.3 9-7.4S17 3.5 12 3.5z"/></svg>',
    group: '<svg viewBox="0 0 24 24"><path d="M9.5 4C5.4 4 2 6.7 2 10c0 1.8 1 3.4 2.6 4.5-.1.9-.6 1.9-1.4 2.6 1.5 0 2.9-.5 3.9-1.3.8.2 1.6.3 2.4.3 4.1 0 7.5-2.7 7.5-6S13.6 4 9.5 4z"/><path opacity=".7" d="M20.3 17.6c1.1-.9 1.7-2 1.7-3.3 0-1.4-.7-2.7-1.9-3.6-.6 3.6-4.3 6.3-8.8 6.4 1.2 1.2 3 1.9 5.1 1.9.6 0 1.1-.1 1.7-.2.8.6 1.9 1 3 1-.5-.6-.8-1.3-.8-2.2z"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z"/></svg>',
    photo: '<svg viewBox="0 0 24 24"><path d="M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm1 12h14l-4.5-6-3.5 4.5-2.5-3L5 17zm3.5-7a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z"/></svg>',
    bank: '<svg viewBox="0 0 24 24"><path d="M3 9.5 12 4l9 5.5V11H3V9.5zM5 12h2v6H5v-6zm4 0h2v6H9v-6zm4 0h2v6h-2v-6zm4 0h2v6h-2v-6zM3 19h18v2H3v-2z"/></svg>',
    story: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="4.2"/></svg>'
  };
  var IC = {
    msg: '#34b36b', group: '#34b36b', phone: '#2f9e5d', bank: '#26357d',
    photo: 'linear-gradient(135deg, #ffc94d, #ff6f61 55%, #9b5cff)', story: 'linear-gradient(135deg, #ff5f8f, #ffad5a)'
  };
  var eur = function (n) {
    var s = Math.abs(n).toFixed(2).replace('.', ',');
    return (n < 0 ? '−' : '') + s + ' €';
  };
  function thread(items, meta) {
    var h = '<div class="th">';
    items.forEach(function (it) {
      if (it.day) h += '<p class="th__day">' + esc(it.day) + '</p>';
      if (it.who) h += '<p class="bub--who">' + esc(it.who) + '</p>';
      h += '<div class="bub bub--' + it.d + '">' + esc(it.s) + (it.t ? '<small>' + it.t + '</small>' : '') + '</div>';
    });
    if (meta) h += '<p class="th__meta' + (meta.bad ? ' is-bad' : '') + '">' + esc(meta.s) + '</p>';
    return h + '</div>';
  }
  function rows(list) {
    return '<ul class="rows">' + list.map(function (r) {
      return '<li><time>' + r.t + '</time><span>' + r.s + '</span><span class="amt' + (r.bad ? ' bad' : '') + '">' + (r.v || '') + '</span>' +
        (r.note ? '<span class="note">' + esc(r.note) + '</span>' : '') + '</li>';
    }).join('') + '</ul>';
  }
  function rollHtml(photos) {
    if (!photos.length) return '<p class="roll__note">Aucune photo.</p>';
    var ghosts = photos.filter(function (p) { return p.ghost; }).length;
    return '<div class="roll">' + photos.map(function (p, i) {
      return '<button type="button" data-i="' + i + '" style="background-image:url(' + p.url + ')" aria-label="photo de ' + hhmm(p.t) + '"><span>' + hhmm(p.t) + '</span></button>';
    }).join('') + '</div>' +
      (ghosts ? '<p class="roll__note">Dont ' + (ghosts > 1 ? NUM[Math.min(10, ghosts)] + ' que tu ne te souviens pas d’avoir prises.' : 'une que tu ne te souviens pas d’avoir prise.') + '</p>' : '');
  }

  function storyPick() {
    var club = L.photos.filter(function (p) { return p.place === 'club'; });
    var target = L.keys.story || at(0, 52);
    if (!club.length) return fakePhoto('club', { flash: true });
    club.sort(function (a, b) { return Math.abs(a.t - target) - Math.abs(b.t - target); });
    var best = club.filter(function (p) { return !p.ghost; })[0] || club[0];
    return best.url;
  }
  function storyText() {
    if (L.keys.story) return 'LE MEILLEUR JOUR DE MA VIE';
    var said = L.said.filter(function (s) { return s.place === 'club'; });
    return said.length ? said[said.length - 1].text : 'LE MEILLEUR JOUR DE MA VIE';
  }

  function cardsDay1() {
    var tourAt = L.keys.tournee, storyAt = L.keys.story || at(0, 52), famAt = L.keys.famille || at(1, 31);
    var typed = L.typed || AUTO1, typedAt = L.typedAt || at(2, 13);
    var pays = [
      { t: tourAt ? Math.max(tourAt + 2, at(23, 4)) : at(23, 47), who: 'LE COMPTOIR', v: tourAt ? 86 : 38, note: tourAt ? '« c’est ma tournée »' : '', tl: tourAt ? 'le Comptoir · ta tournée' : 'le Comptoir' },
      { t: at(0, 31), who: 'LA NUIT — entrée', v: 20, tl: 'la Nuit' },
      { t: at(1, 5), who: 'LA NUIT — bar', v: 56 },
      { t: at(2, 58), who: 'TAXI', v: 47.8, tl: 'taxi · 47,80 €' },
      { t: at(3, 22), who: 'ÉPICERIE DE NUIT', v: 23.4, tl: 'épicerie de nuit' }
    ];
    var total = pays.reduce(function (s, p) { return s + p.v; }, 0), solde = 241.06 - total;
    var photos = L.photos.slice().sort(function (a, b) { return a.t - b.t; });
    var exT = function (t) { return Math.max(typedAt + 1, t); };
    return [
      {
        id: 'story', app: 'Story', icon: 'story', at: storyAt,
        title: '214 personnes ont vu ta story', text: 'Vue par Christophe (boulot), Maman et 212 autres',
        body: '<div class="story" style="background-image:url(' + storyPick() + ')"><p><span>' + esc(storyText()) + ' ✨💊</span></p></div>' +
          '<p class="views"><b>214 vues</b> · vue par Christophe (boulot), Maman, ⚠️ NE PAS ÉCRIRE et 211 autres' +
          '<span class="react">Christophe (boulot) a réagi : 😐</span></p>',
        tl: [{ t: storyAt, s: 'story publique · 214 vues', dark: true }]
      },
      {
        id: 'bank', app: 'Banque', icon: 'bank', at: at(3, 22),
        title: pays.length + ' paiements cette nuit', text: 'Solde : ' + eur(solde),
        body: rows(pays.map(function (p) { return { t: hhmm(p.t), s: esc(p.who), v: eur(-p.v), note: p.note }; })) +
          '<p class="solde' + (solde < 20 ? ' is-bad' : '') + '"><span>Solde</span><span>' + eur(solde) + '</span></p>',
        tl: pays.filter(function (p) { return p.tl; }).map(function (p) { return { t: p.t, s: p.tl }; })
      },
      {
        id: 'ex', app: 'Messages', icon: 'msg', at: exT(at(2, 47)),
        title: '⚠️ NE PAS ÉCRIRE', text: 'toi : je suis devant chez toi',
        body: thread([
          { d: 'out', s: typed, t: hhmm(typedAt), day: 'hier' },
          { d: 'out', s: '?', t: hhmm(exT(at(2, 31))) },
          { d: 'out', s: 'tu dors ?', t: hhmm(exT(at(2, 32))) },
          { d: 'out', s: 'je suis devant chez toi', t: hhmm(exT(at(2, 47))) }
        ], { s: 'Vu à ' + hhmm(exT(at(2, 49))) }),
        tl: [{ t: typedAt, s: 'message à ⚠️ NE PAS ÉCRIRE', dark: true }, { t: exT(at(2, 47)), s: '« je suis devant chez toi »', dark: true }]
      },
      {
        id: 'calls', app: 'Téléphone', icon: 'phone', at: at(9, 5),
        title: 'Maman', text: '3 appels manqués',
        body: rows([
          { t: '09:05', s: '<b>Maman</b> · manqué', v: '↙', bad: true },
          { t: '08:40', s: '<b>Maman</b> · manqué', v: '↙', bad: true },
          { t: '08:12', s: '<b>Maman</b> · manqué', v: '↙', bad: true },
          { t: '03:41', s: '<b>⚠️ NE PAS ÉCRIRE</b> · sortant', v: '14 min 07 s' },
          { t: '03:04', s: '<b>Maman</b> · sortant', v: '2 min 13 s' }
        ]),
        tl: [{ t: at(3, 4), s: 'appel à maman · 2 min' }, { t: at(3, 41), s: 'appel à ⚠️ · 14 min', dark: true }, { t: at(8, 12), s: 'maman rappelle, trois fois' }]
      },
      {
        id: 'djamel', app: 'Messages', icon: 'msg', at: at(10, 51),
        title: '+33 6 •• •• 41 82', text: 'tu viens toujours ? 🥹',
        body: thread([
          { d: 'in', s: 'trop content de t’avoir rencontré·e !!', t: '04:02', day: 'hier' },
          { d: 'in', s: 't’as promis de venir à mon mariage samedi 😂🙏', t: '04:02' },
          { d: 'in', s: 'c’est Djamel', t: '04:03' },
          { d: 'in', s: 'tu viens toujours ? 🥹', t: '10:51', day: 'aujourd’hui' }
        ]),
        tl: [{ t: at(4, 2), s: 'Djamel ? (un mariage, samedi)' }]
      },
      {
        id: 'maman', app: 'Messages', icon: 'msg', at: at(8, 14),
        title: 'Maman', text: 'Tout va bien ? Rappelle-moi.',
        body: thread([
          { d: 'in', s: 'Tu m’as appelée à 3h du matin.', t: '08:13', day: 'aujourd’hui' },
          { d: 'in', s: 'Tu riais. Je comprenais rien.', t: '08:13' },
          { d: 'in', s: 'Tout va bien ? Rappelle-moi.', t: '08:14' }
        ]),
        tl: [{ t: at(8, 13), s: 'maman : « tu riais »' }]
      },
      {
        id: 'famille', app: 'Messages', icon: 'group', at: at(7, 30),
        title: 'Famille 🏡', text: 'Maman : Nous aussi. Tout va bien ?',
        body: thread([
          { d: 'out', s: 'je vous aime tous ❤️❤️❤️', t: hhmm(famAt), day: 'hier' },
          { d: 'in', s: '?', t: '07:02', who: 'Papa', day: 'aujourd’hui' },
          { d: 'in', s: 'Nous aussi. Tout va bien ?', t: '07:30', who: 'Maman' }
        ]),
        tl: [{ t: famAt, s: '« je vous aime tous » · famille' }]
      },
      {
        id: 'boss', app: 'Messages', icon: 'msg', at: at(10, 15),
        title: 'Christophe (boulot)', text: 'Ok.',
        body: thread([
          { d: 'in', s: 'Tu es où ? Réunion à 10h.', t: '09:31', day: 'aujourd’hui' },
          { d: 'in', s: 'Ok.', t: '10:15' }
        ]),
        tl: [{ t: at(9, 31), s: 'réunion manquée' }]
      },
      {
        id: 'copains', app: 'Messages', icon: 'group', at: at(10, 40),
        title: 'les copains 🍻', text: 'Inès : Sam dit que c’est bon',
        body: thread([
          { d: 'in', s: 't’as disparu ?? 😂', t: '01:34', who: 'Inès', day: 'hier' },
          { d: 'in', s: 'dernière fois c’était aux toilettes de la Nuit', t: '01:36', who: 'Malik' },
          { d: 'in', s: 't’es où ??', t: '02:02', who: 'Inès' },
          { d: 'in', s: 'bon. quelqu’un a des nouvelles ?', t: '10:38', who: 'Malik', day: 'aujourd’hui' },
          { d: 'in', s: 'Sam dit que c’est bon', t: '10:40', who: 'Inès' }
        ]),
        tl: [{ t: at(1, 34), s: 'tu disparais' }]
      },
      {
        id: 'photos', app: 'Photos', icon: 'photo', at: at(8, 0),
        title: 'Souvenirs : hier soir', text: photos.length + (photos.length > 1 ? ' photos' : ' photo'),
        body: rollHtml(photos), photos: photos,
        tl: photos.length ? [{ t: photos[0].t, s: photos.length + (photos.length > 1 ? ' photos' : ' photo') + ' (à partir d’ici)' }] : []
      }
    ];
  }

  function cardsDay2() {
    var photos = L.photos.slice().sort(function (a, b) { return a.t - b.t; });
    var typedAt = L.typedAt || at(2, 12);
    return [
      {
        id: 'boss2', app: 'Messages', icon: 'msg', at: at(11, 2),
        title: 'Christophe (boulot)', text: 'Passe me voir à 14h. Il faut qu’on parle.',
        body: thread([
          { d: 'in', s: 'Tu es encore où ?', t: '09:12', day: 'aujourd’hui' },
          { d: 'in', s: 'Passe me voir à 14h. Il faut qu’on parle.', t: '11:02' }
        ]),
        tl: [{ t: at(9, 12), s: 'encore en retard', dark: true }]
      },
      {
        id: 'calls2', app: 'Téléphone', icon: 'phone', at: at(10, 20),
        title: 'Maman', text: '5 appels manqués',
        body: rows([
          { t: '10:20', s: '<b>Maman</b> · manqué', v: '↙', bad: true },
          { t: '09:58', s: '<b>Maman</b> · manqué', v: '↙', bad: true },
          { t: '09:31', s: '<b>Maman</b> · manqué', v: '↙', bad: true },
          { t: '08:47', s: '<b>Maman</b> · manqué', v: '↙', bad: true },
          { t: '08:02', s: '<b>Maman</b> · manqué', v: '↙', bad: true }
        ]),
        tl: [{ t: at(8, 2), s: 'maman, cinq fois' }]
      },
      {
        id: 'maman2', app: 'Messages', icon: 'msg', at: at(10, 21),
        title: 'Maman', text: 'Je m’inquiète vraiment. Réponds, s’il te plaît.',
        body: thread([
          { d: 'in', s: 'Cinq appels. Rien.', t: '10:21', day: 'aujourd’hui' },
          { d: 'in', s: 'Je m’inquiète vraiment. Réponds, s’il te plaît.', t: '10:21' }
        ]),
        tl: []
      },
      {
        id: 'bank2', app: 'Banque', icon: 'bank', at: at(9, 0),
        title: 'Compte à découvert', text: eur(-143.2),
        body: rows([
          { t: '23:58', s: 'LE COMPTOIR', v: eur(-44) },
          { t: '00:40', s: 'LA NUIT', v: eur(-64) },
          { t: '02:51', s: 'TAXI', v: eur(-52.1) },
          { t: '09:00', s: 'Frais de découvert', v: eur(-8), bad: true }
        ]) + '<p class="solde is-bad"><span>Solde</span><span>' + eur(-143.2) + '</span></p>',
        tl: [{ t: at(23, 58), s: 'le Comptoir' }, { t: at(2, 51), s: 'taxi' }]
      },
      {
        id: 'ex2', app: 'Messages', icon: 'msg', at: typedAt,
        title: '⚠️ NE PAS ÉCRIRE', text: 'toi : ' + (L.typed || AUTO2),
        body: thread([{ d: 'out', s: L.typed || AUTO2, t: hhmm(typedAt), day: 'hier' }], { s: 'Non distribué', bad: true }),
        tl: [{ t: typedAt, s: 'message · non distribué', dark: true }]
      },
      {
        id: 'photos2', app: 'Photos', icon: 'photo', at: at(8, 0),
        title: 'Souvenirs : hier soir', text: photos.length + (photos.length > 1 ? ' photos' : ' photo'),
        body: rollHtml(photos), photos: photos,
        tl: photos.length ? [{ t: photos[0].t, s: photos.length + ' photo' + (photos.length > 1 ? 's' : '') }] : []
      }
    ];
  }

  var SAM = {
    1: {
      msgs: ['hey', 'je voulais pas en parler devant les autres', 'tu m’as fait peur cette nuit',
        't’étais dans la baignoire. tu répondais plus. tu respirais bizarre.',
        'on a dû te mettre sur le côté. j’ai pas dormi, je te surveillais jusqu’à 7h.'],
      chips: ['je me souviens de rien', 'mdr t’inquiète ça va', 'pardon'],
      reply: ['je sais. c’est ça qui m’a fait peur.', 'non. ça allait pas.', 't’excuse pas. dis-moi juste un truc.'],
      after: 't’en avais pris combien ?',
      tl: [{ t: at(4, 50), s: 'baignoire · tu respires mal', dark: true }, { t: at(5, 10), s: 'sur le côté', dark: true }, { t: at(7, 0), s: 'Sam veille' }]
    },
    2: {
      msgs: ['hey', 'je t’aime fort, tu le sais', 'mais je peux pas faire ça tous les soirs', 'parles-en à un médecin. s’il te plaît.'],
      chips: ['ok', 'je gère', '…'],
      reply: ['merci. vraiment.', 'non. tu gères pas.', 'je suis là. mais pas comme ça.'],
      after: '',
      tl: []
    }
  };

  /* --- la frise --- */
  var TLD = { a: 22 * 60, m: at(5, 30), b: at(12, 0) };
  function tlFrac(m) { return m <= TLD.m ? 0.8 * (m - TLD.a) / (TLD.m - TLD.a) : 0.8 + 0.2 * (m - TLD.m) / (TLD.b - TLD.m); }
  var TL = { ev: [], bands: [] };
  function tlSetup(spans, known) {
    els.tlTrack.innerHTML = '<div class="tl__axis"></div>';
    els.strip.innerHTML = '';
    TL.ev = []; TL.bands = [];
    spans.forEach(function (s) {
      var a = clamp(tlFrac(s.a), 0, 1), b = clamp(tlFrac(s.b), 0, 1);
      var band = document.createElement('div');
      band.className = 'tl__band';
      band.style.top = (a * 100) + '%'; band.style.height = Math.max(0.6, (b - a) * 100) + '%';
      band.style.setProperty('--c', BAND[s.key] || '#999');
      els.tlTrack.appendChild(band);
      var seg = document.createElement('i');
      seg.style.left = (a * 100) + '%'; seg.style.width = Math.max(0.8, (b - a) * 100) + '%';
      seg.style.setProperty('--c', BAND[s.key] || '#999');
      els.strip.appendChild(seg);
      TL.bands.push({ a: s.a, b: s.b, el: band, seg: seg });
    });
    var edges = spans.map(function (s) { return [s.a, s.b]; }).sort(function (x, y) { return x[0] - y[0]; });
    var holes = [];
    for (var i = 0; i < edges.length; i++) {
      var endA = edges[i][1], nextA = i + 1 < edges.length ? edges[i + 1][0] : at(11, 40);
      if (nextA - endA >= 8) holes.push((endA + nextA) / 2);
    }
    holes.forEach(function (m) {
      var q = document.createElement('span');
      q.className = 'tl__q'; q.textContent = '?';
      q.style.top = (tlFrac(m) * 100) + '%';
      els.tlTrack.appendChild(q);
    });
    known.forEach(function (e) { tlAdd(e, true); });
  }
  function tlAdd(e, known) {
    if (TL.ev.some(function (x) { return x.t === e.t && x.s === e.s; })) return;
    var ev = { t: e.t, s: e.s, dark: !!e.dark, known: !!known, el: null, tick: null };
    TL.ev.push(ev);
    TL.bands.forEach(function (b) {
      if (ev.t >= b.a - 2 && ev.t <= b.b + 2) { b.el.classList.add('is-on'); b.seg.classList.add('is-on'); }
    });
    var tk = document.createElement('b');
    tk.style.left = (clamp(tlFrac(ev.t), 0, 1) * 100) + '%';
    els.strip.appendChild(tk);
    tlLayout();
  }
  function tlLayout() {
    var Hh = els.tlTrack.clientHeight;
    if (!Hh) return;
    var evs = TL.ev.slice().sort(function (a, b) { return a.t - b.t; });
    var prev = -99;
    evs.forEach(function (ev) {
      var y = clamp(tlFrac(ev.t), 0, 1) * Hh, moved = false;
      if (y < prev + 15) { y = prev + 15; moved = true; }
      prev = y;
      if (!ev.el) {
        ev.el = document.createElement('p');
        ev.el.className = 'tl__ev' + (ev.known ? ' is-known' : '') + (ev.dark ? ' is-dark' : '');
        ev.el.innerHTML = '<time>' + hhmm(ev.t) + '</time><span>' + esc(ev.s) + '</span>';
        ev.el.style.margin = '0';
        els.tlTrack.appendChild(ev.el);
      }
      ev.el.style.top = y + 'px';
      ev.el.classList.toggle('is-moved', moved);
      ev.y = y;
    });
    Array.prototype.forEach.call(els.tlTrack.querySelectorAll('.tl__q'), function (q) {
      var qy = parseFloat(q.style.top) / 100 * Hh;
      q.classList.toggle('is-off', evs.some(function (ev) { return Math.abs(ev.y - qy) < 12; }));
    });
  }
  addEventListener('resize', function () { if (!els.morning.hidden) tlLayout(); });

  /* --- les cartes --- */
  var MS = { opened: 0, cards: [], photos: [] };
  function cardEl(c, o) {
    o = o || {};
    var li = document.createElement('li');
    li.className = 'card' + (o.live ? ' is-live' : '');
    li.innerHTML =
      '<button class="card__head" type="button" aria-expanded="false">' +
        '<span class="card__icon" style="--ic:' + (IC[c.icon] || IC.msg) + '">' + (ICONS[c.icon] || ICONS.msg) + '</span>' +
        '<span class="card__app">' + esc(c.app) + '</span>' +
        '<time class="card__time">' + hhmm(c.at) + '</time>' +
        '<span class="card__title">' + esc(c.title) + '</span>' +
        '<span class="card__text">' + esc(c.text) + '</span>' +
      '</button>' +
      '<div class="card__body">' + c.body + '</div>';
    var head = li.querySelector('.card__head');
    head.addEventListener('click', function () { toggleCard(li, c); });
    li._c = c;
    return li;
  }
  function toggleCard(li, c, force) {
    var open = force != null ? force : !li.classList.contains('is-open');
    li.classList.toggle('is-open', open);
    li.querySelector('.card__head').setAttribute('aria-expanded', String(open));
    if (open) {
      AU.sfx('open');
      if (!li._seen) {
        li._seen = true;
        MS.opened++;
        (c.tl || []).forEach(function (e, i) { setTimeout(function () { tlAdd(e, false); }, 250 + i * 180); });
      }
      if (c.photos) MS.photos = c.photos;
    } else li.classList.add('is-seen');
  }
  function setCount(n) {
    els.count.innerHTML = n
      ? '<span>' + n + ' notification' + (n > 1 ? 's' : '') + '</span><small>' + (touch ? 'touche' : 'clique') + ' pour ouvrir</small>'
      : '<span>Aucune notification</span>';
  }
  function dateLabel() {
    try { return new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); }
    catch (e) { return 'aujourd’hui'; }
  }
  function knownEvents() {
    var off = D.n > 1 ? 1 : 0;
    var k = (L.taken || []).map(function (t, i) {
      return { t: t.t, s: i + off === 0 ? 'un comprimé' : ('un ' + ORD[i + off + 1] + ' (je crois)') };
    });
    k.push({ t: D.n === 3 ? at(11, 59) : at(11, 47), s: 'réveil' });
    return k;
  }
  function setupMorning(cards) {
    MS.opened = 0; MS.cards = cards; MS.photos = [];
    els.list.innerHTML = '';
    els.lockDate.textContent = dateLabel();
    els.lockTime.textContent = D.n === 3 ? '14:12' : '11:47';
    setCount(0);
    var spans = L.spans.length ? L.spans : defaultSpans();
    tlSetup(spans, knownEvents());
  }
  function defaultSpans() {
    return [
      { key: 'home', a: at(22, 14), b: at(23, 0) }, { key: 'bar', a: at(23, 2), b: at(0, 20) },
      { key: 'club', a: at(0, 31), b: at(1, 48) }, { key: 'street', a: at(2, 10), b: at(3, 0) },
      { key: 'flat', a: at(3, 20), b: at(4, 30) }, { key: 'bath', a: at(4, 40), b: at(5, 4) }
    ];
  }

  function bubble(th, text, dir) {
    var el = document.createElement('div');
    el.className = 'bub bub--' + dir + ' bub--new';
    el.textContent = text;
    th.appendChild(el);
    try { el.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }); } catch (e) {}
  }
  async function typing(th, sec) {
    var el = document.createElement('div');
    el.className = 'typing';
    el.innerHTML = '<i></i><i></i><i></i>';
    th.appendChild(el);
    try { el.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }); } catch (e) {}
    await wait(sec);
    el.remove();
  }
  async function chips(th, list) {
    var box = document.createElement('div'), pickI = -1;
    box.className = 'chips';
    list.forEach(function (txt, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.textContent = txt;
      b.style.animationDelay = (i * 0.12) + 's';
      b.addEventListener('click', function () { pickI = i; });
      box.appendChild(b);
    });
    th.appendChild(box);
    try { box.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }); } catch (e) {}
    await until(function () { return pickI >= 0; }, 40);
    if (pickI < 0) pickI = 0;
    box.remove();
    return pickI;
  }

  /* --- la plaquette --- */
  function drawBlister(popped) {
    var s = '<defs>' +
      '<linearGradient id="bf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f5f3f0"/><stop offset=".45" stop-color="#d9d5d1"/><stop offset=".55" stop-color="#ecebe7"/><stop offset="1" stop-color="#c8c4bf"/></linearGradient>' +
      '<radialGradient id="bb" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".6" stop-color="#f4f2ef" stop-opacity=".6"/><stop offset="1" stop-color="#cdc8c2" stop-opacity=".7"/></radialGradient>' +
      '<radialGradient id="bh" cx=".5" cy=".5" r=".55"><stop offset="0" stop-color="#2e2824"/><stop offset=".75" stop-color="#4d4540"/><stop offset="1" stop-color="#7d756e"/></radialGradient>' +
      '<radialGradient id="bc" cx=".6" cy=".65" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".7" stop-color="#e9e5e0" stop-opacity=".35"/><stop offset="1" stop-color="#bdb6ae" stop-opacity=".6"/></radialGradient>' +
      '</defs>';
    s += '<rect x="4" y="4" width="332" height="192" rx="16" fill="url(#bf)" stroke="#bab5af"/>';
    s += '<line x1="14" y1="100" x2="326" y2="100" stroke="#b5b0aa" stroke-dasharray="2 5"/>';
    var order = [0, 5, 1, 6, 2, 7, 3, 8, 4, 9], gone = {};
    order.slice(0, popped).forEach(function (i) { gone[i] = 1; });
    for (var i = 0; i < 10; i++) {
      var cx = 42 + (i % 5) * 64, cy = 52 + Math.floor(i / 5) * 96;
      if (gone[i]) {
        var pts = '', R = function (a, b) { return a + Math.random() * (b - a); };
        for (var k = 0; k < 14; k++) {
          var a = k / 14 * Math.PI * 2, r = (k % 2 ? 11 : 16) + R(-2, 2.5);
          pts += (cx + Math.cos(a) * r).toFixed(1) + ',' + (cy + Math.sin(a) * r * 0.86).toFixed(1) + ' ';
        }
        s += '<polygon points="' + pts + '" fill="url(#bh)"/>';
        for (var f = 0; f < 3; f++) {
          var fa = f / 3 * Math.PI * 2 + R(0, 1.8), fr = 15.5, fw = R(0.32, 0.5);
          var p1x = cx + Math.cos(fa - fw) * fr, p1y = cy + Math.sin(fa - fw) * fr * 0.86;
          var p2x = cx + Math.cos(fa + fw) * fr, p2y = cy + Math.sin(fa + fw) * fr * 0.86;
          var tx = cx + Math.cos(fa + R(-0.2, 0.2)) * R(4, 8), ty = cy + Math.sin(fa) * R(4, 8) * 0.86;
          s += '<path d="M' + p1x.toFixed(1) + ' ' + p1y.toFixed(1) + ' L' + tx.toFixed(1) + ' ' + ty.toFixed(1) + ' L' + p2x.toFixed(1) + ' ' + p2y.toFixed(1) + ' z" fill="#dedad5" stroke="#a49e97" stroke-width=".6"/>';
        }
        s += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="26" ry="22" fill="url(#bc)" stroke="#bcb6af"/>';
        for (var c = 0; c < 4; c++) {
          var ca = R(0, Math.PI), cl = R(8, 19), ox = R(-7, 7), oy = R(-6, 6);
          s += '<line x1="' + (cx + ox - Math.cos(ca) * cl).toFixed(1) + '" y1="' + (cy + oy - Math.sin(ca) * cl * 0.8).toFixed(1) +
            '" x2="' + (cx + ox + Math.cos(ca) * cl).toFixed(1) + '" y2="' + (cy + oy + Math.sin(ca) * cl * 0.8).toFixed(1) +
            '" stroke="' + (c % 2 ? '#fff' : '#a8a199') + '" stroke-opacity="' + (c % 2 ? '.85' : '.45') + '" stroke-width="' + (c % 2 ? '1.1' : '.7') + '" stroke-linecap="round"/>';
        }
      } else {
        s += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="26" ry="22" fill="url(#bb)" stroke="#c2bdb7"/>';
        s += '<rect x="' + (cx - 17) + '" y="' + (cy - 6) + '" width="34" height="12" rx="6" fill="#fbfaf8" stroke="#dcd7d1" stroke-width=".8" transform="rotate(-18 ' + cx + ' ' + cy + ')"/>';
        s += '<ellipse cx="' + (cx - 9) + '" cy="' + (cy - 9) + '" rx="8" ry="4" fill="#fff" opacity=".85" transform="rotate(-25 ' + (cx - 9) + ' ' + (cy - 9) + ')"/>';
      }
    }
    els.blisterSvg.innerHTML = s;
  }

  /* ================= les actes ================= */
  var ACT = {};

  ACT.anx = async function () {
    html.classList.add('is-night');
    palette('home', 1, true);
    snap({ warm: 0, wave: 0, anx: 1, bokeh: 0.75, focus: 0.8, trail: 0, smear: 0, drift: 0, light: 0, ca: 0.0025, dbl: 0,
      shake: reduced ? 0 : 1.3, vig: 0.85, grain: 0.11, bloom: 0.25, black: 1, morning: 0, day: 0 });
    to({ black: 0 }, 0.8);
    AU.mood('anx');
    H.bpm = 112; H.vol = 0.55; H.amt = 1;
    W.min = 22 * 60 + 14; W.rate = 0;
    hud(true, 'chez toi');
    document.title = 'ce soir';
    await wait(1.4);
    line('Encore une journée de merde.', 99, { cls: 'is-mono is-tremble', keep: true });
    await wait(2.8);
    var TH = ['t’as répondu à Christophe ?', 'ils ont tous vu que t’étais pas bien', 'le loyer', 'respire',
      'pourquoi t’as dit ça', 'demain 9h', 't’y arriveras jamais', 'ton cœur bat trop vite', 'tout le monde s’en fout', 'respire'];
    for (var i = 0; i < TH.length; i++) { thought(TH[i]); await wait(0.5); }
    await wait(1.1);
    hideSay(); clearThoughts();
    await wait(0.9);
    await holdPill({
      above: 'Juste un.', label: 'maintiens pour le prendre', dur: 1.3,
      onProgress: function (p) { H.bpm = 112 - 34 * p; to({ shake: (reduced ? 0 : 1.3) * (1 - p) }, 4); }
    });
    L.known = 1;
    L.taken = [{ t: W.min }];
    await swallowFx(1);
    return 'rise';
  };

  ACT.rise = async function () {
    enterPlace('home', 22 * 60 + 16, 22 * 60 + 47, 26);
    nightOn();
    N.noClick = true;
    await wait(1.4);
    await line('oh.', 2.0);
    await line('ça desserre.', 2.3);
    await line('putain.', 1.9);
    await line('c’est trop bon.', 3.2);
    N.noClick = false;
    hint(true);
    await wait(touch ? 9 : 8);
    await toastSam();
    return 'bar';
  };

  ACT.bar = async function () {
    enterPlace('bar', 23 * 60 + 2, 24 * 60 + 18, 27, { melt: true });
    nightOn();
    await wait(12);
    await encore({ window: 7 });
    await wait(6.5);
    return 'club';
  };

  ACT.club = async function () {
    enterPlace('club', 24 * 60 + 31, 25 * 60 + 48, 22, { melt: true });
    hint(false);
    await wait(9);
    ghostShot(false);
    await wait(9.5);
    await blackout(2.6, 26 * 60 + 10, [[0.5, 'laugh']]);
    return 'street';
  };

  ACT.street = async function () {
    enterPlace('street', 26 * 60 + 10, 27 * 60, 21, { cut: true });
    unblack();
    await wait(2.6);
    await phoneMoment();
    await wait(5.5);
    await ghostShot(true);
    await blackout(3.4, 27 * 60 + 20, [[0.3, 'door'], [0.7, 'engine'], [2.7, 'ding']]);
    return 'flat';
  };

  ACT.flat = async function () {
    enterPlace('flat', 27 * 60 + 20, 28 * 60 + 30, 17, { cut: true });
    unblack();
    await wait(8);
    ghostShot(false);
    await wait(8.5);
    await blackout(3.6, 28 * 60 + 40, [[0.5, 'water']]);
    return 'bath';
  };

  ACT.bath = async function () {
    enterPlace('bath', 28 * 60 + 40, 29 * 60 + 4, 18, { cut: true });
    unblack();
    H.bpm = 46; H.vol = 0.3; H.amt = 0.5;
    await wait(2.4);
    ghostShot(false);
    await line('c’est chaud.', 2.4);
    await line('c’est doux.', 2.4);
    await line('je ferme les yeux.', 2.8);
    await line('deux secondes.', 2.6, { keep: true });
    to({ black: 1 }, 0.45);
    AU.fadeOut(4);
    await wait(2.2);
    hideSay();
    await wait(2.4);
    nightOff();
    return 'wake';
  };

  ACT.wake = async function () {
    nightOff();
    snap({ black: 1 });
    H.bpm = 0;
    AU.mood('void');
    await wait(2.6);
    AU.sfx('buzz');
    await wait(1.6);
    AU.sfx('buzz');
    await wait(1.0);
    await line(D.n === 3 ? '14:12' : '11:47', 2.2, { cls: 'is-clock' });
    html.classList.remove('is-night', 'is-play');
    html.classList.add('is-day');
    snap({ morning: 1, trail: 0, smear: 0, drift: 0, water: 0, rain: 0, light: 0, bokeh: 0, beat: 0, anx: 0, shake: 0,
      dbl: 0.4, ca: 0.006, day: 1, vig: 0.55, grain: 0.035, bloom: 0, black: 0, white: 1, cold: 0, dawn: 0, sun: 0, tol: 0 });
    to({ white: 0 }, 0.5);
    to({ dbl: 0 }, 0.22);
    to({ ca: 0.0015 }, 0.3);
    H.bpm = 56; H.vol = 0.16; H.amt = 0.85;
    AU.mood('morning');
    document.title = 'hier';
    return 'morning';
  };

  ACT.morning = async function () {
    var cards = D.n === 1 ? cardsDay1() : D.n === 2 ? cardsDay2() : [];
    setupMorning(cards);
    els.morning.classList.remove('is-gone', 'is-shake', 'is-drown');
    els.morning.classList.add('is-blurry');
    els.morning.hidden = false;
    els.morning.scrollTop = 0;
    tlLayout();
    await wait(0.25);
    els.morning.classList.remove('is-blurry');
    await wait(1.8);
    if (!cards.length) {
      setCount(0);
      els.list.innerHTML = '<li class="lock__empty">Personne n’a écrit.</li>';
      await wait(4.5);
      return 'blister';
    }
    var asc = cards.slice().sort(function (a, b) { return a.at - b.at; });
    for (var i = 0; i < asc.length; i++) {
      els.list.prepend(cardEl(asc[i]));
      setCount(i + 1);
      AU.sfx('notif');
      await wait(0.24);
    }
    await until(function () { return MS.opened >= Math.min(D.n === 1 ? 6 : 4, cards.length - 1); }, 85);
    await wait(2.2);
    return 'sam';
  };

  ACT.sam = async function () {
    var S = SAM[D.n] || SAM[2];
    els.lockTime.textContent = D.n === 1 ? '11:52' : '12:31';
    AU.sfx('buzz');
    try { els.morning.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); } catch (e) { els.morning.scrollTop = 0; }
    var c = { id: 'sam', app: 'Messages', icon: 'msg', at: D.n === 1 ? at(11, 52) : at(12, 31), title: 'Sam', text: 'hey', body: '<div class="th"><p class="th__day">aujourd’hui</p></div>' };
    var li = cardEl(c, { live: true });
    els.list.prepend(li);
    setCount(els.list.children.length);
    await until(function () { return li.classList.contains('is-open'); }, 7);
    if (!li.classList.contains('is-open')) toggleCard(li, c, true);
    li.classList.remove('is-live');
    var th = li.querySelector('.th');
    for (var i = 0; i < S.msgs.length; i++) {
      await typing(th, 0.8 + S.msgs[i].length * 0.014);
      bubble(th, S.msgs[i], 'in');
      AU.sfx('msg');
      await wait(0.45);
    }
    var r = await chips(th, S.chips);
    bubble(th, S.chips[r], 'out');
    await typing(th, 1.3);
    bubble(th, S.reply[r], 'in');
    AU.sfx('msg');
    S.tl.forEach(function (e, k) { setTimeout(function () { tlAdd(e, false); }, 300 + k * 200); });
    if (S.after) {
      await wait(1.2);
      await typing(th, 1.1);
      bubble(th, S.after, 'in');
      AU.sfx('msg');
    }
    await wait(2.6);
    return 'blister';
  };

  ACT.blister = async function () {
    var d = D.n, known = Math.max(1, L.known), missing = d === 3 ? 10 : Math.min(10, known + (d === 1 ? 1 : 2));
    var popped = d === 3 ? 10 : Math.min(10, (D.popped || 0) + missing);
    D.popped = popped;
    drawBlister(popped);
    els.blister.classList.remove('is-out', 'is-cold');
    els.blister.hidden = false;
    await wait(1.5);
    if (d === 3) {
      await line('Il n’en reste plus.', 3.4, { keep: true, low: true });
    } else {
      await line('Tu te souviens d’en avoir pris ' + NUM[known] + '.', 3.1, { low: true });
      await line('Il en manque ' + NUM[missing] + (d > 1 ? ' de plus.' : '.'), 3.6, { keep: true, low: true });
      tlAdd({ t: at(1, 58), s: 'un ' + ORD[missing] + ' ?', dark: true }, false);
    }
    L.missing = missing;
    await wait(1.4);
    return 'descent';
  };

  ACT.descent = async function () {
    var d = D.n;
    to({ cold: 1 }, 0.35);
    els.blister.classList.add('is-cold');
    H.bpm = 94; H.vol = 0.42; H.amt = 1;
    AU.mood('cold');
    to({ shake: reduced ? 0 : 0.9, vig: 0.75 }, 0.5);
    els.morning.classList.add('is-shake', 'is-drown');
    var TH = d === 1
      ? ['214 personnes', '14 minutes au téléphone', '« je suis devant chez toi »', 'Christophe a vu', 'maman a entendu',
         't’as dit quoi ?', 'tout le monde sait', 'il en manque ' + NUM[L.missing || 3], 'plus jamais', 't’es irrécupérable']
      : d === 2
        ? ['Christophe, 14h', '−143,20 €', '« non distribué »', 'Sam', 'maman, cinq fois', 'encore', 'plus jamais', 'tu gères pas']
        : ['personne', 'tes mains tremblent', 'il en reste plus', 'ton cœur', 't’as pas dormi', 'appelle quelqu’un'];
    for (var i = 0; i < TH.length; i++) {
      thought(TH[i]);
      AU.sfx(i % 3 === 1 ? 'buzz' : 'notif');
      H.bpm += 3;
      await wait(0.52);
    }
    await wait(1.4);
    hideSay();
    els.blister.classList.add('is-out');
    els.morning.classList.add('is-gone');
    clearThoughts();
    await wait(1.1);
    els.blister.hidden = true;
    return d >= 3 ? 'breathe' : 'choice';
  };

  ACT.choice = async function () {
    var r = await holdPill({
      above: 'Juste un demi. Pour tenir la journée.', label: 'maintiens pour le prendre', dur: 0.9, alt: 'ou respire.',
      sr: 'maintenir pour prendre un demi-comprimé',
      onProgress: function (p) { H.bpm = lerp(124, 92, p); }
    });
    return r === 'alt' ? 'breathe' : 'again';
  };

  ACT.again = async function () {
    els.morning.classList.remove('is-shake');
    await swallowFx(0.6);
    snap({ wave: 3 });
    to({ cold: 0, shake: 0, vig: 0.5 }, 0.6);
    await line('ça va mieux.', 2.4);
    var prev = L;
    D.n++;
    L = newLog();
    L.known = 1;
    L.taken = [];
    L.prevPhotos = prev.photos;
    to({ black: 1 }, 1.4);
    AU.fadeOut(1.5);
    await wait(1.6);
    els.morning.hidden = true;
    els.morning.classList.remove('is-gone', 'is-shake', 'is-drown');
    html.classList.remove('is-day');
    html.classList.add('is-night');
    snap({ morning: 0, day: 0, cold: 0, dawn: 0, white: 0, black: 1, warm: 1, wave: 3, anx: 0 });
    H.bpm = 0;
    document.title = 'ce soir';
    await line('ce soir.<small>encore</small>', 2.8, { html: true });
    return D.n === 2 ? 'night2' : 'night3';
  };

  ACT.night2 = async function () {
    AU.tol(0.42);
    W.min = 22 * 60 + 40;
    enterPlace('bar', 22 * 60 + 40, 23 * 60 + 52, 13, { cut: true, phrases: BAR2 });
    unblack(); nightOn();
    await wait(4.5);
    await encore({ window: 6, big: true });
    await wait(2.5);
    await blackout(2.8, 25 * 60 + 55, [[0.5, 'laugh']]);
    enterPlace('street', 25 * 60 + 55, 26 * 60 + 45, 11, { cut: true, phrases: STREET2 });
    unblack();
    await wait(1.6);
    await phoneMoment({ auto: true, text: AUTO2 });
    await wait(2.2);
    await ghostShot(true);
    await blackout(3, 28 * 60 + 50, [[0.4, 'water']]);
    enterPlace('bath', 28 * 60 + 50, 29 * 60 + 2, 8, { cut: true });
    unblack();
    H.bpm = 44; H.vol = 0.3; H.amt = 0.5;
    await wait(1.8);
    await line('encore.', 2.4, { keep: true });
    to({ black: 1 }, 0.5);
    AU.fadeOut(3.5);
    await wait(3.4);
    hideSay();
    nightOff();
    return 'wake';
  };

  ACT.night3 = async function () {
    AU.tol(0.85);
    W.min = 22 * 60 + 10;
    enterPlace('grey', 22 * 60 + 10, 23 * 60 + 20, 12, { cut: true });
    unblack(); nightOn();
    await wait(3.5);
    await line('ça fait plus rien.', 3.2);
    await wait(4);
    await blackout(1.5, 23 * 60 + 30);
    nightOff();
    return 'wake';
  };

  ACT.breathe = async function () {
    els.morning.classList.add('is-gone');
    var b = els.breath, down = false, done = 0;
    b.classList.remove('is-in', 'is-out-breath', 'is-done');
    Array.prototype.forEach.call(els.breathDots.children, function (i) { i.classList.remove('is-on'); });
    els.breathLabel.textContent = 'maintiens pour inspirer';
    b.hidden = false;
    b.tabIndex = 0;
    try { b.focus({ preventScroll: true }); } catch (e) {}
    var dn = function (e) { if (e.button) return; down = true; if (e.cancelable) e.preventDefault(); };
    var up = function () { down = false; };
    var kd = function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); down = true; } };
    var ku = function (e) { if (e.key === ' ' || e.key === 'Enter') down = false; };
    b.addEventListener('pointerdown', dn);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    addEventListener('keydown', kd);
    addEventListener('keyup', ku);
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    while (done < 3) {
      if (done) els.breathLabel.textContent = 'inspire';
      var pressed = await until(function () { return down; }, done ? 7 : 11);
      b.classList.remove('is-out-breath');
      b.classList.add('is-in');
      els.breathLabel.textContent = 'inspire';
      AU.breath(0);
      var t0 = T.now;
      if (pressed) await until(function () { return !down; }, 6); else await wait(4);
      if (pressed && T.now - t0 < 1.4) {
        els.breathLabel.textContent = 'plus longtemps';
        b.classList.remove('is-in');
        AU.breath(1);
        await wait(1.4);
        continue;
      }
      b.classList.remove('is-in');
      b.classList.add('is-out-breath');
      els.breathLabel.textContent = 'expire';
      AU.breath(2);
      await wait(4.8);
      done++;
      els.breathDots.children[done - 1].classList.add('is-on');
      H.bpm = Math.max(60, H.bpm - 14); H.vol *= 0.7;
      to({ cold: Math.max(0, 1 - done / 3), dawn: done / 3 * 0.9, sun: done / 3 * 0.6, shake: (reduced ? 0 : 0.9) * (1 - done / 3), vig: 0.6 - done * 0.08 }, 0.5);
      els.morning.classList.remove('is-shake');
      if (done === 1) AU.mood('calm');
    }
    b.removeEventListener('pointerdown', dn);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', up);
    removeEventListener('keydown', kd);
    removeEventListener('keyup', ku);
    els.breathLabel.textContent = '';
    b.classList.add('is-done');
    H.bpm = 0;
    to({ cold: 0, dawn: 1, sun: 1, shake: 0, vig: 0.35, grain: 0.03 }, 0.35);
    await wait(2);
    b.hidden = true;
    await line('C’est moins bon.', 3.2);
    await line('Mais demain, tu t’en souviendras.', 3, { keep: true });
    return 'end';
  };

  ACT.og = async function () {
    html.classList.add('is-night', 'is-og');
    palette('home', 1, true);
    snap(Object.assign({}, BASE_FX, { warm: 1, wave: 3, bokeh: 1.15, focus: 0.16, light: 0.9, bloom: 0.22, split: 1, day: 0.6,
      vig: 0.4, grain: 0.035, black: 0, white: 0, anx: 0, shake: 0, ca: 0.003, dbl: 0, trail: 0.6, drift: 0.3 }));
    M.x = M.sx = 0.26; M.y = M.sy = 0.4; M.last = 1e9;
    var cards = cardsDay1(), box = document.createElement('div');
    box.className = 'og';
    box.innerHTML = '<div class="og__l"><p class="og__k">xan</p><p class="og__t">ce soir.</p></div>' +
      '<div class="og__r"><p class="og__t">hier.</p><ul class="og__list"></ul></div>';
    ['boss', 'calls', 'photos'].forEach(function (id) {
      var c = cards.filter(function (k) { return k.id === id; })[0];
      if (c) box.querySelector('.og__list').appendChild(cardEl(c));
    });
    document.body.appendChild(box);
    return null;
  };

  ACT.end = async function () {
    html.classList.add('is-end');
    els.end.hidden = false;
    document.title = 'xan';
    return null;
  };

  els.again.addEventListener('click', function () { location.href = location.pathname; });

  /* ================= l’entrée ================= */
  async function gate() {
    html.classList.add('is-gate');
    palette('gate', 1, true);
    snap({ black: 1, warm: 1, wave: 3, bokeh: 0.55, focus: 0.3, trail: 0.7, drift: 0.5, light: 0.3, vig: 0.75, grain: 0.07, bloom: 0.45, ca: 0.002 });
    to({ black: 0 }, 0.7);
    var withSound = await new Promise(function (res) {
      els.goSound.addEventListener('click', function () { res(true); }, { once: true });
      els.goMute.addEventListener('click', function () { res(false); }, { once: true });
    });
    AU.init(!withSound);
    AU.mood('gate');
    els.snd.hidden = false;
    sndSync();
    els.gate.classList.add('is-out');
    to({ black: 1 }, 2.2);
    await wait(1.2);
    els.gate.hidden = true;
    html.classList.remove('is-gate');
  }

  function sndSync() {
    els.snd.setAttribute('aria-pressed', String(!AU.muted));
    els.snd.setAttribute('aria-label', AU.muted ? 'activer le son' : 'couper le son');
  }
  els.snd.addEventListener('click', function (e) { e.stopPropagation(); AU.setMuted(!AU.muted); sndSync(); });

  addEventListener('keydown', function (e) {
    var tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'm' || e.key === 'M') { if (!els.snd.hidden) { AU.setMuted(!AU.muted); sndSync(); } }
    else if (e.key === 'Escape' && !els.lightbox.hidden) els.lightbox.hidden = true;
    else if ((e.key === ' ' || e.key === 'Enter') && N.on && !N.paused && tag !== 'BUTTON') {
      e.preventDefault();
      flashAt(M.sx * innerWidth, M.sy * innerHeight);
    }
  });

  els.list.addEventListener('click', function (e) {
    var b = e.target.closest('.roll button');
    if (!b) return;
    var li = b.closest('.card'), list = (li && li._c && li._c.photos) || MS.photos, ph = list[+b.dataset.i];
    if (!ph) return;
    els.lbImg.src = ph.url;
    els.lbCap.textContent = hhmm(ph.t) + (ph.ghost ? ' · ?' : '');
    els.lightbox.hidden = false;
  });
  els.lightbox.addEventListener('click', function () { els.lightbox.hidden = true; });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) AU.suspend(); else { AU.resume(); lastTs = performance.now(); }
  });

  /* ================= la boucle d’image ================= */
  var lastTs = performance.now();
  function frame(ts) {
    requestAnimationFrame(frame);
    var rdt = Math.min(0.1, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    var dt = rdt * FAST;
    T.now += dt;
    if (T.waits.length) {
      for (var i = T.waits.length - 1; i >= 0; i--) {
        var w = T.waits[i], ok = false, val = false;
        if (w.fn && w.fn()) { ok = true; val = true; } else if (T.now >= w.at) { ok = true; }
        if (ok) { T.waits.splice(i, 1); w.res(val); }
      }
    }
    W.min += W.rate * dt;
    if (W.show) {
      var m = Math.floor(W.min);
      if (m !== W.shown) { W.shown = m; els.clock.textContent = hhmm(m); }
    }
    for (var k in VT) {
      if (k === 'flash') continue;
      V[k] += (VT[k] - V[k]) * Math.min(1, dt * (VR[k] || 1.5));
    }
    V.flash *= Math.exp(-dt * 7);
    var pk = Math.min(1, dt * palRate);
    for (var p = 0; p < 5; p++) {
      var a = Pc[PK[p]], b = Pt[PK[p]];
      a[0] += (b[0] - a[0]) * pk; a[1] += (b[1] - a[1]) * pk; a[2] += (b[2] - a[2]) * pk;
    }
    if (H.bpm > 0) {
      H.ph += dt * H.bpm / 60;
      if (H.ph >= 1) { H.ph %= 1; AU.thump(H.vol); }
      var e1 = Math.exp(-H.ph * 7), e2 = H.ph > 0.17 ? 0.55 * Math.exp(-(H.ph - 0.17) * 8) : 0;
      V.throbOut = (e1 + e2) * H.amt * (reduced ? 0.25 : 1);
    } else V.throbOut *= 0.9;
    if (N.place && N.place.beat && N.on) {
      var age = AU.kickAge ? AU.kickAge() : -1, bb;
      if (age >= 0 && age < 1) bb = Math.exp(-age * 7);
      else { beatPh += dt * 118 / 60; bb = Math.exp(-(beatPh % 1) * 7); }
      V.beat = bb * (reduced ? 0.25 : 0.75);
    } else V.beat *= 0.9;
    var idle = T.now - M.last > 3.5;
    var tx = idle ? 0.5 + 0.26 * Math.sin(T.now * 0.11) : M.x;
    var ty = idle ? 0.5 + 0.18 * Math.sin(T.now * 0.15 + 1.3) : M.y;
    var lk = Math.min(1, rdt * M.lag);
    M.sx += (tx - M.sx) * lk; M.sy += (ty - M.sy) * lk;
    GL.render(T.now, rdt, V, Pc, { x: M.sx, y: M.sy });
  }
  requestAnimationFrame(frame);

  /* ================= banc d’essai (?at=…) ================= */
  function fakeNight() {
    var keys = ['home', 'bar', 'bar', 'club', 'club', 'club', 'street', 'flat'];
    var times = [at(22, 40), at(23, 21), at(23, 58), at(0, 44), at(0, 52), at(1, 20), at(2, 26), at(3, 49)];
    keys.forEach(function (k, i) { L.photos.push({ t: times[i], url: fakePhoto(k, { flash: true }), place: k, ghost: false }); });
    L.photos.push({ t: at(4, 44), url: fakePhoto('bath', { ghost: true }), place: 'bath', ghost: true });
    L.photos.push({ t: at(2, 55), url: fakePhoto('street', { ghost: true, finger: true }), place: 'street', ghost: true });
    L.typed = Q.get('typed') || 'tu me manques. on peut se voir ?';
    L.typedAt = at(2, 14);
    L.keys = { tournee: at(23, 24), story: at(0, 49) };
    L.said = [{ t: at(0, 49), text: 'LE MEILLEUR JOUR DE MA VIE', key: 'story', place: 'club' }];
    L.known = +(Q.get('known') || 2);
    L.taken = [{ t: at(22, 14) }, { t: at(23, 41) }].slice(0, L.known);
  }
  async function debug(atName) {
    AU.init(Q.get('sound') !== '1');
    AU.mood('gate');
    els.gate.hidden = true;
    els.snd.hidden = false; sndSync();
    D.n = +(Q.get('day') || 1);
    var nightActs = { rise: 1, bar: 1, club: 1, street: 1, flat: 1, bath: 1, night2: 1, night3: 1 };
    if (atName === 'anx') return 'anx';
    if (nightActs[atName]) {
      html.classList.add('is-night');
      snap({ black: 1, warm: 1, wave: 3, anx: 0, shake: 0, grain: 0.05, vig: 0.45 });
      to({ black: 0 }, 2);
      L.known = 1; L.taken = [{ t: 22 * 60 + 14 }];
      return atName;
    }
    fakeNight();
    if (atName === 'og') return 'og';
    html.classList.add('is-day');
    snap({ morning: 1, trail: 0, smear: 0, bokeh: 0, light: 0, day: 1, vig: 0.55, grain: 0.035, bloom: 0, black: 0, white: 0, ca: 0.0015 });
    H.bpm = 56; H.vol = 0.16; H.amt = 0.85;
    AU.mood('morning');
    document.title = 'hier';
    if (atName === 'morning') return 'morning';
    var cards = D.n === 1 ? cardsDay1() : D.n === 2 ? cardsDay2() : [];
    setupMorning(cards);
    cards.slice().sort(function (a, b) { return b.at - a.at; }).forEach(function (c) { els.list.appendChild(cardEl(c)); });
    setCount(cards.length);
    els.morning.hidden = false;
    tlLayout();
    var open = Q.get('open');
    if (open) {
      Array.prototype.forEach.call(els.list.children, function (li) {
        if (open === 'all' || open.split(',').indexOf(li._c.id) >= 0) toggleCard(li, li._c, true);
      });
    }
    if (atName === 'cards') return null;
    if (atName === 'end') {
      els.morning.classList.add('is-gone');
      snap({ dawn: 1, sun: 1, vig: 0.35, grain: 0.03 });
      line('Mais demain, tu t’en souviendras.', 1, { keep: true });
      return 'end';
    }
    if (atName === 'breathe' || atName === 'choice') { els.morning.classList.add('is-gone'); snap({ cold: 1 }); H.bpm = 110; }
    return atName;
  }

  async function run() {
    var step;
    try {
      if (AT && AT !== 'gate') step = await debug(AT);
      else { await gate(); step = 'anx'; }
      while (step) { window.XAN.act = step; step = await ACT[step](); }
      window.XAN.act = 'done';
    } catch (err) {
      console.error('[xan]', err);
    }
  }
  window.XAN = { V: V, L: L, D: D, T: T, MS: MS, flashAt: flashAt, log: function () { return L; } };
  run();
})();
