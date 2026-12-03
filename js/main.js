/* xan — notice : information de l’utilisateur
   orchestration : défilement, états, interactions */
(function () {
  'use strict';

  /* ---------- utilitaires ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => {
    if (a === b) return x >= b ? 1 : 0;
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const pad2 = (n) => String(n).padStart(2, '0');
  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const absTop = (el) => { let y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; };

  const root = document.documentElement;
  const body = document.body;
  const main = $('#notice');
  const params = new URLSearchParams(location.search);
  const DEBUG = params.has('at');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(hover: none), (pointer: coarse)').matches;
  if (touch) root.classList.add('is-touch');
  if (reduced) root.classList.add('is-reduced');

  const GL = window.XGL || { ok: false, U: {}, render() {}, resize() {} };
  const AU = window.XAU;
  if (!GL.ok) root.classList.add('no-webgl');

  /* ---------- textes ---------- */
  const THOUGHTS = [
    'tu as fermé la porte ?', 'ils te regardent', 'ton cœur bat trop vite', 'et si c’était grave', 'et si', 'et si',
    'respire', 'tu respires mal', 'réponds au message', 'ne réponds pas', 'trop tard', 'tu as dit une bêtise en 2014',
    'ils parlent de toi', 'tu n’as rien fait aujourd’hui', 'le loyer', 'pourquoi tu es comme ça ?', 'dors',
    'il est 4 h 12', 'il est 4 h 13', 'tu ne dormiras pas', 'ça va passer ?', 'ça ne passe pas',
    'trop de bruit', 'trop de monde', 'tout le monde a remarqué', 'tu as oublié quelque chose', 'quoi ?',
    'rappelle-les', 'fais semblant', 'souris', 'tu transpires', 'ta main tremble', 'ils ne t’aiment pas vraiment',
    'et si tu t’évanouissais, là', 'sors', 'reste', 'demain', 'demain encore', 'ça recommence', 'tu exagères',
    'calme-toi', 'pourquoi tu ne dis rien ?', 'on t’attend', 'excuse-toi', 'ça se voit', 'n’y pense pas'
  ];
  const NOTIFS = [
    '3 appels manqués', 'maman : tu vas bien ?', 'vu à 23:47', 'batterie faible : 3 %',
    'rappel : rdv 9 h', '« il faut qu’on parle »', 'nouveau message', '12 notifications'
  ];
  const DIARY = [
    'un demi, pour l’avion. le ciel était en coton.',
    'un, pour dormir. j’ai dormi. j’avais oublié ce que c’était.',
    'un, pour la réunion. personne n’a rien vu.',
    'un, pour le dîner chez eux. j’ai ri au bon moment.',
    'un, parce que c’était bien, hier.',
    'un. pourquoi pas.',
    'un, le dimanche, pour rien. c’est ça, le luxe.',
    'un et demi. le premier ne fait plus pareil.',
    'deux. juste aujourd’hui.',
    'deux.',
    'j’ai dit au médecin que je dormais mal. c’était vrai, avant.',
    'deux, avec un verre. ne pas mélanger. j’ai mélangé.',
    'je ne me souviens pas du jour treize.',
    'maman a appelé. je crois que j’ai répondu.',
    'trois. le monde est en guimauve.',
    'j’ai compté ceux qui restent avant de regarder l’heure.',
    'le matin, mes mains tremblent. le premier les calme.',
    'je ne le prends plus pour aller bien. je le prends pour aller normal.',
    'un autre médecin. une autre ordonnance.',
    'j’ai annulé. j’ai annulé. j’ai annulé.',
    ' ',
    'l’angoisse revient plus fort qu’avant. c’est elle qui m’attend, le soir, maintenant.',
    'je cache la boîte. de qui ?',
    'il fait beau dehors, je crois.',
    'je ne ressens plus rien. ni le bien ni le mal. tiède.',
    'j’ai essayé d’arrêter d’un coup. mon cœur a hurlé toute la nuit.',
    'j’ai repris.',
    'quel jour on est ?',
    '…',
    'la boîte est vide.'
  ];
  const DAYS = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];
  const DAYS_FULL = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  const SEC_NAMES = ['notice', 'qu’est-ce que c’est', 'avant de prendre', 'comment prendre', 'effets indésirables', 'conserver', 'contenu de l’emballage'];

  /* ---------- éléments ---------- */
  const els = {
    gate: $('#gate'), gateSound: $('#gate-sound'), gateMute: $('#gate-mute'),
    swallow: $('#swallow'), after: $('#after'), title: $('#title'),
    sound: $('#sound'), hudSec: $('#hud-sec'), hudDose: $('#hud-dose'),
    rail: $$('.rail a'), progress: $('.progress'),
    chapters: $$('section[data-chapter]'),
    pin: $('#pin'), blister: $('#blister'), diary: $('#diary'), bmsg: $('#bmsg'),
    mEffect: $('#m-effect'), mNeed: $('#m-need'), mDay: $('#m-day'),
    sev: $('#sevrage'), sevItems: $$('#sevrage-list li'),
    amn: $('#amnesia'), amnText: $('#amnesia-text'),
    sed: $('#fx-sed'), fat: $('#fx-fat'), conf: $('#fx-conf'),
    breath: $('#breath'), breathCircle: $('#breath-circle'), breathLabel: $('#breath-label'),
    components: $('#components'), release: $('#release'), today: $('#today'), reread: $('#reread')
  };

  /* ---------- état ---------- */
  const S = {
    gateOpen: false, gateAt: 0, started: false, swallowAt: -100, t: 0, last: performance.now(),
    mouse: { x: innerWidth / 2, y: innerHeight / 2, nx: 0.5, ny: 0.5, moved: false },
    inkDark: false, inkK: 0, lastFlash: -9,
    cur: { anx: 1, calm: 0, glitch: 0, depr: 0, dawn: 0, pills: 0, tol: 0, flash: 0, swallow: 0, beat: 0, breath: 0 },
    heart: { ph: 0, last: -10 },
    instant: false, shakeOn: false, crashed: false, forgot: false,
    breathT: 0, breathPh: -1,
    lastInk: '', lastSoft: -1, lastChroma: -1, lastTr: '', lastBg: '', lastProg: '',
    sec: -1, chTops: [], pinEnd: Infinity, kf: []
  };
  const SMOOTH = ['anx', 'calm', 'glitch', 'depr', 'dawn', 'pills', 'tol', 'breath'];
  const RATES = { glitch: 5, calm: 2.2, breath: 3, tol: 2, pills: 1.8 };

  /* =====================================================================
     découpage du texte
     ===================================================================== */
  function splitWords(el, start = 0) {
    let i = start;
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(/([ \t\n\r\f]+)/);
          const frag = document.createDocumentFragment();
          parts.forEach((p) => {
            if (!p) return;
            if (/^[ \t\n\r\f]+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            const s = document.createElement('span');
            s.className = 'w';
            s.style.setProperty('--i', i++);
            s.textContent = p;
            frag.appendChild(s);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(el);
    return i;
  }
  function splitChars(el) {
    const txt = el.textContent.trim();
    el.textContent = '';
    const sr = document.createElement('span');
    sr.className = 'sr'; sr.textContent = txt;
    el.appendChild(sr);
    Array.from(txt).forEach((c, i) => {
      const s = document.createElement('span');
      s.className = 'ch'; s.setAttribute('aria-hidden', 'true');
      s.style.setProperty('--i', i);
      s.textContent = c === ' ' ? ' ' : c;
      el.appendChild(s);
    });
  }

  /* =====================================================================
     pensées intrusives
     ===================================================================== */
  const Thoughts = (() => {
    const layer = $('#thoughts');
    const list = [];
    let level = 0, target = 0;
    function spawn(prefill) {
      const el = document.createElement('span');
      const r = Math.random();
      let cls = 'th', txt = pick(THOUGHTS);
      if (r < 0.07) cls += ' th--big';
      else if (r < 0.2) { cls += ' th--notif'; txt = pick(NOTIFS); }
      else if (r < 0.34) cls += ' th--red';
      else if (r < 0.45) cls += ' th--upper';
      else if (r < 0.51) cls += ' th--strike';
      el.className = cls;
      el.textContent = txt;
      layer.appendChild(el);
      const w = innerWidth, h = innerHeight;
      const o = {
        el, x: rand(-0.04, 0.84) * w, y: rand(0.04, 0.94) * h,
        vx: rand(-16, 16), vy: rand(-11, 11),
        life: prefill ? rand(0.7, 3) : 0, max: rand(3.8, 8.5),
        peak: rand(0.35, 0.92) * (cls.includes('big') ? 0.5 : 1), s: rand(0.88, 1.12)
      };
      list.push(o);
      if (cls.includes('notif') && level > 0.5 && !S.started) AU.ping();
    }
    /* densité proportionnelle à la surface : sur un téléphone, la notice doit rester lisible sous le bruit */
    function cap() {
      const c = Math.round(clamp(innerWidth * innerHeight / 1296000, 0.3, 1) * 36);
      return touch ? Math.min(14, c) : c;
    }
    function update(dt) {
      level += (target - level) * (1 - Math.exp(-dt * 1.5));
      const want = Math.round(level * cap());
      if (list.length < want && Math.random() < dt * 14 * level) spawn(false);
      const j = reduced ? 0 : level * level * 2.6;
      for (let i = list.length - 1; i >= 0; i--) {
        const o = list[i];
        o.life += dt * (0.6 + level * 0.8) + (level < 0.05 ? dt * 3 : 0);
        const a = Math.min(clamp(o.life / 0.6), clamp((o.max - o.life) / 1.2)) * o.peak * clamp(level * 1.3);
        o.x += o.vx * dt * (0.4 + level);
        o.y += o.vy * dt * (0.4 + level);
        const jx = j ? rand(-j, j) : 0, jy = j ? rand(-j, j) : 0;
        o.el.style.opacity = a.toFixed(3);
        o.el.style.transform = `translate3d(${(o.x + jx).toFixed(1)}px,${(o.y + jy).toFixed(1)}px,0) scale(${o.s})`;
        if (o.life >= o.max) { o.el.remove(); list.splice(i, 1); }
      }
    }
    function sink() {
      const old = list.splice(0);
      old.forEach((o) => {
        o.el.classList.add('is-sinking');
        o.el.style.transform = `translate3d(${o.x.toFixed(1)}px,${(o.y + 110).toFixed(1)}px,0) scale(${(o.s * 0.92).toFixed(2)})`;
      });
      level = 0; target = 0;
      setTimeout(() => old.forEach((o) => o.el.remove()), 3800);
    }
    function clear() { list.splice(0).forEach((o) => o.el.remove()); level = 0; }
    return {
      update, sink, clear, spawn, cap,
      force(v) { level = v; target = v; },
      set target(v) { target = v; }
    };
  })();

  /* =====================================================================
     le compagnon : un comprimé qui suit le curseur
     ===================================================================== */
  const Companion = (() => {
    const layer = $('#companion');
    const pills = [];
    let mode = 'off';
    function add(n) {
      if (mode === 'fall' || mode === 'gone') return;
      for (let k = 0; k < n; k++) {
        const el = document.createElement('i');
        el.className = 'cp';
        layer.appendChild(el);
        const last = pills[pills.length - 1];
        const corner = touch || !S.mouse.moved;
        const x = last ? last.x : corner ? innerWidth - 34 : S.mouse.x + 16;
        const y = last ? last.y : corner ? innerHeight - 34 : S.mouse.y + 20;
        pills.push({ el, x, y, vx: 0, vy: 0, a: rand(0, 6.28), va: 0, o: 0 });
      }
      mode = 'follow';
    }
    function release() {
      if (mode !== 'follow') return;
      mode = 'fall';
      pills.forEach((p) => { p.vx = rand(-70, 70); p.vy = rand(-220, -80); p.va = rand(-7, 7); });
    }
    function update(dt) {
      if (mode === 'off' || mode === 'gone') return;
      const W = innerWidth, H = innerHeight;
      for (let i = 0; i < pills.length; i++) {
        const p = pills[i];
        if (mode === 'follow') {
          let tx, ty;
          if (touch || !S.mouse.moved) { tx = W - 34 - (i % 12) * 27; ty = H - 34 - Math.floor(i / 12) * 18 + Math.sin(S.t * 1.3 + i) * 4; }
          else if (i === 0) { tx = S.mouse.x + 18; ty = S.mouse.y + 22; }
          else { const q = pills[i - 1]; tx = q.x - 16 * Math.cos(q.a); ty = q.y - 16 * Math.sin(q.a); }
          const k = i === 0 ? 60 : 150, d = i === 0 ? 11 : 17;
          p.vx += ((tx - p.x) * k - p.vx * d) * dt;
          p.vy += ((ty - p.y) * k - p.vy * d) * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (Math.hypot(p.vx, p.vy) > 10) {
            let da = Math.atan2(p.vy, p.vx) - p.a;
            da = Math.atan2(Math.sin(da), Math.cos(da));
            p.a += da * clamp(dt * 8);
          }
          p.o = Math.min(1, p.o + dt * 1.5);
        } else {
          p.vy += 1100 * dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
          if (p.y > H - 7 && p.vy > 0) {
            p.y = H - 7; p.vy *= -0.4; p.vx *= 0.72; p.va *= 0.6;
            if (Math.abs(p.vy) < 50) p.vy = 0;
          }
          p.o = Math.max(0, p.o - dt * 0.25);
        }
        p.el.style.opacity = p.o.toFixed(3);
        p.el.style.transform = `translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,0) rotate(${p.a.toFixed(3)}rad)`;
      }
      if (mode === 'fall' && pills.every((p) => p.o <= 0)) {
        pills.splice(0).forEach((p) => p.el.remove());
        mode = 'gone';
      }
    }
    return { add, release, update, get count() { return pills.length; } };
  })();

  /* =====================================================================
     la plaquette
     ===================================================================== */
  const B = { popped: 0, manual: 0, effect: 0, alvs: [], autoStarted: false, lastAuto: 0, times: [], done: false, msgT: 0 };

  function buildBlister() {
    const bl = els.blister;
    if (!bl) return;
    $('.blister__print', bl).textContent = Array(90).fill('alprazolam 0,25 mg').join(' · ');
    for (let i = 0; i < 30; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'alv';
      b.setAttribute('aria-label', `comprimé ${i + 1}, ${DAYS_FULL[i % 7]}`);
      b.innerHTML = '<span class="alv__holewrap"><span class="alv__hole"></span></span><span class="alv__dome"><span class="alv__pill"></span></span><span class="alv__day">' + DAYS[i % 7] + '</span>';
      b.addEventListener('pointerdown', () => b.classList.add('is-press'));
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, () => b.classList.remove('is-press')));
      b.addEventListener('click', () => pop(i, false, false));
      bl.appendChild(b);
      B.alvs.push(b);
    }
    bl.addEventListener('pointermove', (e) => {
      const r = bl.getBoundingClientRect();
      bl.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      bl.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
    });
  }

  function jag() {
    const pts = [], N = 13, rot = rand(0, 6.28);
    for (let k = 0; k < N; k++) {
      const a = rot + (k / N) * Math.PI * 2;
      const r = (k % 2 ? 31 : 45) + rand(-6, 6);
      pts.push(`${(50 + Math.cos(a) * r).toFixed(1)}% ${(50 + Math.sin(a) * r * 0.9).toFixed(1)}%`);
    }
    return `polygon(${pts.join(',')})`;
  }

  function pop(i, auto, quiet) {
    const a = B.alvs[i];
    if (!a || a.classList.contains('is-popped') || !S.started) return;
    B.popped++;
    const n = B.popped, tolBefore = (n - 1) / 30;
    a.classList.add('is-popped');
    a.classList.remove('is-press');
    a.setAttribute('aria-disabled', 'true');
    a.tabIndex = -1;
    $('.alv__hole', a).style.clipPath = jag();
    const gain = 0.92 * Math.pow(1 - tolBefore, 1.35) + 0.07;
    B.effect = Math.min(1.25, B.effect + gain);
    if (!quiet) {
      /* photosensibilité : jamais plus de ~3 éclairs par seconde, et plus doux quand ça s’enchaîne tout seul */
      if (S.t - S.lastFlash > 0.36) {
        S.cur.flash = Math.max(S.cur.flash, auto ? 0.18 + gain * 0.3 : 0.35 + gain * 0.65);
        S.lastFlash = S.t;
      }
      flyPill($('.alv__pill', a));
      AU.pop(n, tolBefore, gain);
    }
    if (!auto) { B.manual++; B.times.push(performance.now()); }
    addDiary(n);
    els.mDay.textContent = pad2(n);
    els.hudDose.textContent = pad2(n);
    if (n === 1 || n === 16) Companion.add(1);
    if (!quiet) blisterMessage(n, auto);
    if (n >= 30) {
      B.done = true;
      els.blister.classList.add('is-empty');
      if (!quiet) { setTimeout(() => showMsg('La boîte est vide. Tu peux descendre.', 4600), 900); AU.empty(); }
      shortenPin();
    }
  }

  /* boîte vidée à la main : il ne reste rien à faire dans l’épingle,
     on raccourcit ce qui reste à faire défiler (tout se passe sous l’écran, rien ne saute) */
  function shortenPin() {
    const pin = els.pin;
    if (!pin) return;
    const vh = Math.max(1, innerHeight), into = Math.max(0, -pin.getBoundingClientRect().top);
    const h = Math.round(into + vh * 1.45);
    if (h < pin.offsetHeight - 4) {
      pin.style.height = h + 'px';
      remeasure();
    }
  }

  function flyPill(src) {
    if (!src || !src.animate) return;
    const r = src.getBoundingClientRect();
    const f = document.createElement('span');
    f.className = 'fly-pill';
    Object.assign(f.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    body.appendChild(f);
    const dx = innerWidth / 2 - (r.left + r.width / 2), dy = innerHeight * 0.52 - (r.top + r.height / 2);
    const rot = rand(-220, 220);
    const anim = f.animate([
      { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1, filter: 'blur(0px)' },
      { transform: `translate(${dx * 0.25}px,${dy * 0.25 - 70}px) scale(1.7) rotate(${rot * 0.3}deg)`, opacity: 1, filter: 'blur(0px)', offset: 0.32 },
      { transform: `translate(${dx}px,${dy}px) scale(${touch ? 7 : 11}) rotate(${rot}deg)`, opacity: 0, filter: 'blur(16px)' }
    ], { duration: reduced ? 450 : 1150, easing: 'cubic-bezier(.33,0,.2,1)', fill: 'forwards' });
    anim.onfinish = () => f.remove();
  }

  function addDiary(n) {
    const ol = els.diary;
    if (!ol) return;
    const li = document.createElement('li');
    const b = document.createElement('b');
    b.textContent = 'jour ' + pad2(n);
    li.appendChild(b);
    li.appendChild(document.createTextNode(DIARY[n - 1] || '…'));
    ol.prepend(li);
    while (ol.children.length > 7) ol.lastElementChild.remove();
  }

  function showMsg(txt, dur = 2800) {
    if (!els.bmsg) return;
    els.bmsg.textContent = txt;
    els.bmsg.classList.add('show');
    clearTimeout(B.msgT);
    B.msgT = setTimeout(() => els.bmsg.classList.remove('show'), dur);
  }
  function blisterMessage(n, auto) {
    if (auto) return;
    if (n === 15 && B.times.length >= 8) {
      const t = B.times, early = (t[3] - t[0]) / 3, late = (t[t.length - 1] - t[t.length - 4]) / 3;
      if (late < early * 0.8) { showMsg('Tu appuies de plus en plus vite.'); return; }
    }
    const M = {
      1: 'Oh.', 3: 'C’est doux, hein ?', 6: 'Encore un. Pour la route.', 9: 'Tu ne lis plus. Tu appuies.',
      12: 'Tu peux t’arrêter quand tu veux.', 18: 'Tu sais qu’il ne fait plus rien ?', 24: 'Encore.'
    };
    if (M[n]) showMsg(M[n]);
  }

  function blisterAuto(p) {
    if (B.done || !S.started) return;
    const minPop = p < 0.3 ? 0 : Math.ceil(smooth(0.3, 0.92, p) * 30);
    if (B.popped < minPop && S.t - B.lastAuto > 0.13) {
      const next = B.alvs.findIndex((a) => !a.classList.contains('is-popped'));
      if (next < 0) return;
      if (!B.autoStarted) {
        B.autoStarted = true;
        showMsg(B.manual ? 'Tu n’as plus besoin d’appuyer.' : 'Tu n’as même pas eu besoin d’appuyer.', 3800);
      }
      pop(next, true, false);
      B.lastAuto = S.t;
    }
  }
  function finishQuietly() {
    if (B.done || !S.started) return;
    for (let k = 0; k < 30 && !B.done; k++) {
      const nx = B.alvs.findIndex((a) => !a.classList.contains('is-popped'));
      if (nx < 0) break;
      pop(nx, true, true);
    }
  }
  function blisterTargets() {
    const tol = B.popped / 30;
    return {
      calm: clamp(0.3 * (1 - tol) + B.effect * (1 - 0.35 * tol)),
      anx: clamp(0.22 + 0.6 * tol - 0.55 * B.effect, 0.05, 1),
      pills: clamp(B.effect * 1.1),
      tol
    };
  }

  /* =====================================================================
     images-clés du défilement
     ===================================================================== */
  function Y(sel, f = 0) { const el = $(sel); return el ? absTop(el) + el.offsetHeight * f : 0; }
  function measure() {
    const raw = [
      [0, { anx: 0.1, calm: 1, glitch: 0, depr: 0, dawn: 0, pills: 1 }],
      [Y('#s1'), { anx: 0.06, calm: 1, pills: 1 }],
      [Y('#s2'), { anx: 0.08, calm: 0.95, pills: 0.75 }],
      [Y('#s2', 1), { anx: 0.14, calm: 0.85, pills: 0.45 }],
      [Y('#s3-after'), { anx: 0.42, calm: 0.32, pills: 0 }],
      [Y('#s3-after', 1), { anx: 0.46, calm: 0.25 }],
      [Y('#amnesia'), { anx: 0.5, calm: 0.13 }],
      [Y('#sevrage'), { anx: 0.62, calm: 0.03, glitch: 0 }],
      [Y('#sevrage', 0.2), { anx: 0.8, calm: 0, glitch: 0.25 }],
      [Y('#sevrage', 0.88), { anx: 1, glitch: 1 }],
      [Y('#sevrage', 0.965), { anx: 1, glitch: 1, depr: 0 }],
      [Y('#sevrage', 1), { anx: 0.04, glitch: 0, depr: 1 }],
      [Y('#breath'), { anx: 0.02, depr: 0.96, dawn: 0 }],
      [Y('#breath', 0.9), { depr: 0.75, dawn: 0.22 }],
      [Y('#s6', 0.12), { depr: 0.25, dawn: 0.8 }],
      [Y('#s6', 0.45), { depr: 0, dawn: 1.25 }],
      [Y('#s6', 1), { depr: 0, dawn: 2 }]
    ];
    let prev = {};
    S.kf = raw.map(([y, v]) => { const o = Object.assign({}, prev, v); prev = o; return { y, v: o }; })
      .sort((a, b) => a.y - b.y);
    S.chTops = els.chapters.map((c) => absTop(c));
    S.pinEnd = Y('#pin', 1);
  }
  const KEYS = ['anx', 'calm', 'glitch', 'depr', 'dawn', 'pills'];
  function sampleKF(y) {
    const kf = S.kf;
    if (!kf.length) return {};
    if (y <= kf[0].y) return kf[0].v;
    for (let i = 1; i < kf.length; i++) {
      if (y <= kf[i].y) {
        const a = kf[i - 1], b = kf[i], t = smooth(a.y, b.y, y), o = {};
        KEYS.forEach((k) => { o[k] = lerp(a.v[k], b.v[k], t); });
        return o;
      }
    }
    return kf[kf.length - 1].v;
  }

  /* =====================================================================
     porte, déglutition
     ===================================================================== */
  function syncSound() {
    const on = !AU.muted;
    els.sound.classList.toggle('is-off', !on);
    els.sound.setAttribute('aria-pressed', String(on));
    els.sound.setAttribute('aria-label', on ? 'Couper le son' : 'Activer le son');
  }
  function openGate(sound) {
    if (S.gateOpen) return;
    S.gateOpen = true;
    S.gateAt = S.t;
    AU.setMuted(!sound);
    AU.start();
    root.classList.add('gate-open');
    els.gate.classList.add('is-open');
    setTimeout(() => { els.gate.style.display = 'none'; }, 1800);
    setTimeout(() => {
      els.swallow.classList.add('is-ready');
      try { els.swallow.focus({ preventScroll: true }); } catch (e) { /* rien */ }
    }, 2900);
    syncSound();
  }
  function start(skip) {
    if (S.started) return;
    S.started = true;
    root.classList.remove('is-locked');
    root.classList.add('is-started');
    if (skip) { S.swallowAt = -100; S.cur.swallow = 1; Thoughts.clear(); return; }
    els.swallow.classList.add('is-gone');
    try { els.swallow.blur(); } catch (e) { /* rien */ }
    AU.start();
    AU.swallow();
    S.swallowAt = S.t + 0.45;
    Thoughts.sink();
    setTimeout(() => {
      els.after.innerHTML = 'effet attendu dans vingt minutes<br>faites défiler en attendant';
      els.after.classList.add('show');
    }, 2600);
  }

  /* =====================================================================
     révélations
     ===================================================================== */
  function onReveal(el) {
    if (el.id === 'fx-dep') Companion.add(Companion.count ? 3 : 1);
    else if (el.id === 'restore') setTimeout(() => els.components.classList.add('restored'), 700);
    else if (el.id === 'toi') setTimeout(() => Companion.release(), 1400);
  }
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); onReveal(en.target); }
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 }) : null;

  /* =====================================================================
     effets indésirables
     ===================================================================== */
  function forgetEarlier() {
    $$('#s1 .w, #s2 .w, #s3-after .w').forEach((w) => {
      if (Math.random() < 0.2 && w.getBoundingClientRect().bottom < 0) w.classList.add('forgotten');
    });
  }
  function shuffle(s) {
    const a = Array.from(s);
    for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
    return a.join('');
  }
  function setupConfusion() {
    const el = els.conf;
    if (!el) return;
    const word = el.textContent.trim();
    el.innerHTML = '';
    const vis = document.createElement('span'); vis.setAttribute('aria-hidden', 'true'); vis.textContent = word;
    const sr = document.createElement('span'); sr.className = 'sr'; sr.textContent = word;
    el.append(vis, sr);
    setInterval(() => {
      if (!el.classList.contains('is-in') || reduced) return;
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      vis.textContent = Math.random() < 0.72 ? shuffle(word) : word;
    }, 640);
  }

  /* =====================================================================
     respiration
     ===================================================================== */
  function breathStep(dt, rect, vh) {
    if (!rect) return 0;
    const vis = clamp(1 - Math.abs(rect.top + rect.height / 2 - vh / 2) / (vh * 0.8));
    if (vis < 0.05 || !S.started) {
      if (S.breathPh !== -1) { S.breathPh = -1; AU.breath(-1); }
      return 0;
    }
    S.breathT = (S.breathT + dt) % 12;
    const t = S.breathT;
    let b, ph;
    if (t < 4) { b = easeInOut(t / 4); ph = 0; }
    else if (t < 6) { b = 1; ph = 1; }
    else { b = 1 - easeInOut((t - 6) / 6); ph = 2; }
    if (ph !== S.breathPh) {
      S.breathPh = ph;
      els.breathLabel.textContent = ['inspire', 'garde', 'expire'][ph];
      AU.breath(ph);
    }
    els.breathCircle.style.setProperty('--b', (0.34 + 0.66 * b).toFixed(3));
    return Number.isFinite(b * vis) ? b * vis : 0;
  }

  /* =====================================================================
     la page blanche : les mots s’envolent
     ===================================================================== */
  function setupRelease() {
    const inp = els.release;
    if (!inp) return;
    let timer = 0;
    function release() {
      clearTimeout(timer);
      const txt = inp.value.trim();
      if (!txt) return;
      const r = inp.getBoundingClientRect(), cs = getComputedStyle(inp);
      const wrap = document.createElement('div');
      wrap.className = 'released';
      wrap.setAttribute('aria-hidden', 'true');
      Object.assign(wrap.style, {
        left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px',
        fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontStyle: cs.fontStyle, fontWeight: cs.fontWeight,
        letterSpacing: cs.letterSpacing, color: cs.color, padding: cs.padding
      });
      Array.from(txt).forEach((c) => {
        const s = document.createElement('span');
        s.textContent = c === ' ' ? ' ' : c;
        wrap.appendChild(s);
      });
      body.appendChild(wrap);
      inp.value = '';
      const spans = Array.from(wrap.children);
      spans.forEach((s, i) => {
        if (!s.animate) return;
        const up = rand(0.35, 0.8) * innerHeight, dx = rand(-70, 70), rot = rand(-60, 60);
        s.animate([
          { transform: 'translate(0,0) rotate(0deg)', opacity: 1, filter: 'blur(0px)' },
          { transform: `translate(${dx * 0.3}px,${-up * 0.3}px) rotate(${rot * 0.3}deg)`, opacity: 1, filter: 'blur(0px)', color: '#fff4dc', offset: 0.35 },
          { transform: `translate(${dx}px,${-up}px) rotate(${rot}deg)`, opacity: 0, filter: 'blur(6px)', color: '#ffe2a8' }
        ], { duration: rand(2600, 4400), delay: i * 45, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'forwards' });
      });
      setTimeout(() => wrap.remove(), spans.length * 45 + 4800);
      AU.chime();
    }
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); release(); } });
    inp.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(release, 1900); });
    inp.addEventListener('blur', () => { if (inp.value.trim()) release(); });
  }

  /* =====================================================================
     la loupe
     ===================================================================== */
  function setupLoupe() {
    const fine = $('#fine'), text = $('#fine-text');
    if (!fine || !text) return;
    const lp = $('.loupe', fine), inner = $('.loupe__inner', fine);
    const clone = text.cloneNode(true);
    clone.removeAttribute('id');
    inner.appendChild(clone);
    const Z = 3.4;
    let R = 115;
    const sync = () => { clone.style.width = text.offsetWidth + 'px'; R = lp.offsetWidth / 2 || 115; };
    const move = (e) => {
      const r = text.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      lp.style.left = x + 'px';
      lp.style.top = y + 'px';
      inner.style.transform = `translate(${(R - x * Z).toFixed(1)}px,${(R - y * Z).toFixed(1)}px) scale(${Z})`;
    };
    fine.addEventListener('pointerenter', (e) => { if (fine.classList.contains('is-big')) return; sync(); move(e); fine.classList.add('is-looking'); });
    fine.addEventListener('pointerdown', (e) => { if (fine.classList.contains('is-big')) return; sync(); move(e); fine.classList.add('is-looking'); });
    fine.addEventListener('pointermove', (e) => { if (!fine.classList.contains('is-big')) move(e); });
    fine.addEventListener('pointerleave', () => fine.classList.remove('is-looking'));
    fine.addEventListener('pointercancel', () => fine.classList.remove('is-looking'));
    fine.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') fine.classList.remove('is-looking'); });
    const btn = $('#fine-big');
    btn.addEventListener('click', () => {
      const big = fine.classList.toggle('is-big');
      fine.classList.remove('is-looking');
      btn.setAttribute('aria-pressed', String(big));
      btn.textContent = big ? 'les remettre en petit' : 'les lire en grand';
    });
    addEventListener('resize', sync);
  }

  /* =====================================================================
     rendu des variables dérivées
     ===================================================================== */
  const LIGHT = [243, 237, 231], GREY = [168, 170, 176], DARK = [36, 26, 58], BROWN = [62, 38, 26];
  const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  /* encre : claire ou foncée selon la luminance estimée du fond.
     bascule franche (avec hystérésis) puis fondu court dans le temps —
     jamais d’encre à mi-chemin qui stagne sur un fond à mi-chemin. */
  function applyInk(dt) {
    const C = S.cur;
    const dw = clamp(C.dawn), late = clamp(C.dawn - 1);
    const calmEff = C.calm * clamp(C.swallow * 1.4);
    let L = lerp(0.05, 0.84, calmEff);
    L = lerp(L, 0.06, C.depr);
    L = lerp(L, 0.34 + 0.6 * smooth(0, 0.5, late), dw);
    if (S.inkDark) { if (L < 0.44) S.inkDark = false; } else if (L > 0.56) S.inkDark = true;
    const kT = S.inkDark ? 1 : 0;
    S.inkK = S.instant ? kT : S.inkK + (kT - S.inkK) * Math.min(1, dt * 3.4);
    const k = smooth(0, 1, S.inkK);
    const light = mix3(LIGHT, GREY, C.depr * (1 - dw));
    const dark = mix3(DARK, BROWN, dw);
    const ink = mix3(light, dark, k).map((v) => Math.round(v / 3) * 3);
    /* à l’aube le fond est un dégradé : un halo sombre plus dense garde l’encre claire lisible sur le soleil */
    const ha = (0.22 + 0.22 * Math.abs(k - 0.5) * 2 + (k < 0.5 ? 0.26 * dw : 0)).toFixed(2);
    const rgb = ink.join(','), key = rgb + '|' + ha;
    if (key !== S.lastInk) {
      S.lastInk = key;
      root.style.setProperty('--ink', `rgb(${rgb})`);
      root.style.setProperty('--ink-dim', `rgba(${rgb},.6)`);
      root.style.setProperty('--ink-faint', `rgba(${rgb},.24)`);
      const h = k > 0.5 ? '255,248,242' : '6,4,8';
      root.style.setProperty('--halo', `rgba(${h},${ha})`);
    }
  }
  function applyVars() {
    const C = S.cur;
    const soft = clamp(C.calm * clamp(C.swallow * 1.4) * (1 - C.depr) * (1 - C.glitch) + clamp(C.dawn) * 0.6) * 100;
    const s = Math.round(soft / 5) * 5;
    if (s !== S.lastSoft) {
      S.lastSoft = s;
      root.style.setProperty('--soft', s);
      root.style.setProperty('--wonk', s > 60 ? 1 : 0);
    }
    const ch = reduced ? 0 : Math.round(C.glitch * 12) / 2;
    if (ch !== S.lastChroma) {
      S.lastChroma = ch;
      root.style.setProperty('--chroma', ch + 'px');
      root.classList.toggle('is-glitch', ch >= 1);
    }
  }
  function applyShake() {
    const g = S.cur.glitch;
    if (reduced || g < 0.04) {
      if (S.shakeOn) { main.style.transform = ''; S.shakeOn = false; }
      return;
    }
    S.shakeOn = true;
    const a = Math.pow(g, 1.6) * 4.5;
    main.style.transform = `translate3d(${rand(-a, a).toFixed(1)}px,${rand(-a, a).toFixed(1)}px,0) rotate(${(rand(-a, a) * 0.05).toFixed(3)}deg)`;
  }
  function fallbackBg() {
    const C = S.cur, dw = clamp(C.dawn), late = clamp(C.dawn - 1);
    let c = mix3([12, 6, 9], [246, 214, 214], C.calm * clamp(C.swallow * 1.4));
    c = mix3(c, [14, 15, 18], C.depr);
    c = mix3(c, mix3([110, 72, 92], [248, 222, 196], late), dw);
    const key = c.map((v) => v | 0).join(',');
    if (key !== S.lastBg) { S.lastBg = key; body.style.backgroundColor = `rgb(${key})`; }
  }

  function heartStep(dt) {
    const C = S.cur;
    let bpm = (58 + 64 * C.anx) * (1 - 0.2 * C.calm) + 28 * C.glitch;
    bpm = lerp(bpm, 46, C.depr * (1 - C.glitch));
    bpm = lerp(bpm, 64, clamp(C.dawn) * 0.85);
    const irr = C.glitch > 0.3 ? rand(0.55, 1.6) : 1;
    S.heart.ph += dt * (bpm / 60) * irr;
    if (S.heart.ph >= 1) {
      S.heart.ph %= 1;
      S.heart.last = S.t;
      const ramp = S.started ? 1 : (S.gateOpen ? smooth(0, 4, S.t - S.gateAt) : 0);
      const vol = clamp(0.1 + 0.9 * C.anx * (1 - 0.85 * C.calm) + 0.35 * C.glitch + 0.25 * C.depr * (1 - clamp(C.dawn)), 0, 1.2) * ramp;
      AU.thump(vol);
    }
    const tb = S.t - S.heart.last;
    const e = Math.max(Math.exp(-tb * 9), tb > 0.17 ? 0.7 * Math.exp(-(tb - 0.17) * 9) : 0);
    C.beat = e * clamp(0.3 + C.anx + C.depr * 0.5);
  }

  function navStep(sy, vh, cy) {
    let sec = 0;
    for (let i = 0; i < S.chTops.length; i++) if (cy >= S.chTops[i]) sec = i + 1;
    if (sec !== S.sec) {
      S.sec = sec;
      els.rail.forEach((a, i) => a.classList.toggle('active', i + 1 === sec));
      els.hudSec.textContent = SEC_NAMES[sec];
    }
    const max = Math.max(1, S.docH - vh);
    const pr = clamp(sy / max).toFixed(4);
    if (pr !== S.lastProg) { S.lastProg = pr; els.progress.style.transform = 'scaleX(' + pr + ')'; }
  }

  /* =====================================================================
     boucle
     ===================================================================== */
  function step(dt) {
    const vh = Math.max(1, innerHeight), sy = scrollY, cy = sy + vh * 0.5;
    const C = S.cur;

    /* --- lectures (géométrie) --- */
    const rPin = els.pin && els.pin.getBoundingClientRect();
    const rSev = els.sev && els.sev.getBoundingClientRect();
    const rAmn = els.amn && els.amn.getBoundingClientRect();
    const rSed = els.sed && els.sed.getBoundingClientRect();
    const rFat = els.fat && els.fat.getBoundingClientRect();
    const rBreath = els.breath && els.breath.getBoundingClientRect();
    let toForget = null;
    if (S.started && rAmn && rAmn.top < vh && rAmn.bottom > -40) {
      const line = vh * 0.36;
      toForget = S.amnWords.filter((w) => !w._gone && w.getBoundingClientRect().bottom < line);
    }

    /* --- cibles --- */
    const T = { anx: 1, calm: 0, glitch: 0, depr: 0, dawn: 0, pills: 0, tol: 0, breath: 0 };
    if (S.started) Object.assign(T, sampleKF(cy));
    else T.anx = 0.45 + 0.55 * (S.gateOpen ? smooth(0, 5, S.t - S.gateAt) : 0);
    C.swallow = S.started ? clamp((S.t - S.swallowAt) / 3.4) : 0;

    /* plaquette */
    let wb = 0;
    if (rPin && S.started) {
      const span = Math.max(1, rPin.height - vh);
      const p = clamp(-rPin.top / span);
      wb = smooth(vh * 0.55, 0, rPin.top) * smooth(0, vh * 0.55, rPin.bottom - vh);
      if (rPin.top < vh && rPin.bottom > 0) blisterAuto(p);
      if (rPin.bottom < vh * 0.35) finishQuietly();
    }
    B.effect = Math.max(0, B.effect - dt * (0.035 + 0.28 * (B.popped / 30)));
    if (wb > 0.001) {
      const BT = blisterTargets();
      T.anx = lerp(T.anx, BT.anx, wb);
      T.calm = lerp(T.calm, BT.calm, wb);
      T.pills = lerp(T.pills, BT.pills, wb);
      T.tol = BT.tol * wb;
    }
    if (S.started && B.popped && cy > S.pinEnd) T.tol = Math.max(T.tol, (B.popped / 30) * 0.3 * (1 - T.depr) * (1 - clamp(T.dawn)));
    if (rPin && rPin.top < vh && rPin.bottom > 0) {
      els.mEffect.style.setProperty('--v', clamp(B.effect).toFixed(3));
      els.mNeed.style.setProperty('--v', (B.popped / 30).toFixed(3));
    }

    /* pensées : angoisse d’avant, puis le rebond du sevrage */
    let th = S.started ? 0 : (S.gateOpen ? smooth(0.3, 4.5, S.t - S.gateAt) : 0);
    if (rSev && S.started) {
      const p = clamp(-rSev.top / Math.max(1, rSev.height - vh));
      if (rSev.top < vh && rSev.bottom > 0) {
        const n = els.sevItems.length;
        els.sevItems.forEach((li, k) => li.classList.toggle('on', p > (k + 0.5) / (n + 1.5)));
        const tr = (0.5 + p * 3.5).toFixed(1) + 'px';
        if (tr !== S.lastTr) { S.lastTr = tr; root.style.setProperty('--tr', tr); }
      }
      if (rSev.top < vh * 0.5 && rSev.bottom > vh * 0.5) th = smooth(0.05, 0.7, p) * 1.25;
      if (rSev.bottom < vh * 0.5) {
        if (!S.crashed) {
          S.crashed = true;
          C.glitch = 0; C.anx = 0.08; C.calm = 0; C.depr = Math.max(C.depr, 0.88);
          Thoughts.clear();
          AU.cut();
        }
      } else if (rSev.bottom > vh * 0.8) S.crashed = false;
    }
    Thoughts.target = th;

    /* amnésie */
    if (toForget) toForget.forEach((w) => { w._gone = true; w.classList.add('gone'); });
    if (S.started && rAmn && !S.forgot && rAmn.bottom < 0) { S.forgot = true; forgetEarlier(); }

    /* sédation, fatigue */
    if (rSed && rSed.bottom > 0 && rSed.top < vh) {
      const p = clamp(1 - (rSed.top + rSed.height / 2) / vh);
      els.sed.style.setProperty('--sed', (smooth(0.35, 0.78, p) * 10).toFixed(1) + 'px');
    }
    if (rFat && rFat.bottom > 0 && rFat.top < vh) {
      const p = clamp(1 - (rFat.top + rFat.height / 2) / vh);
      els.fat.style.setProperty('--fat', lerp(-0.025, 0.5, smooth(0.3, 0.8, p)).toFixed(3) + 'em');
    }

    T.breath = breathStep(dt, rBreath, vh);

    /* --- lissage --- */
    for (let i = 0; i < SMOOTH.length; i++) {
      const k = SMOOTH[i];
      const f = S.instant ? 1 : 1 - Math.exp(-dt * (RATES[k] || 2.4));
      C[k] += (T[k] - C[k]) * f;
    }
    C.flash *= Math.exp(-dt * 2.4);

    heartStep(dt);
    applyInk(dt);
    applyVars();
    applyShake();
    Thoughts.update(dt);
    Companion.update(dt);

    if (GL.ok) {
      const U = GL.U;
      for (const k in C) U[k] = C[k];
      if (reduced) U.glitch = C.glitch * 0.25;
      U.mx = S.mouse.nx; U.my = S.mouse.ny;
      GL.render(reduced ? S.t * 0.35 : S.t, dt);
    } else fallbackBg();
    AU.set(C);
    navStep(sy, vh, cy);
  }

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.0005, (now - S.last) / 1000));
    S.last = now;
    S.t += dt;
    step(dt);
    requestAnimationFrame(frame);
  }

  /* =====================================================================
     mise en place
     ===================================================================== */
  function remeasure() { measure(); S.docH = document.documentElement.scrollHeight; }

  function init() {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    if (!DEBUG) { root.classList.add('is-locked'); window.scrollTo(0, 0); }

    /* texte */
    if (els.title) {
      splitChars(els.title);
      $$('.ch', els.title).forEach((c) => {
        c.style.setProperty('--jx', rand(-3, 3).toFixed(1) + 'px');
        c.style.setProperty('--jy', rand(-2.5, 2.5).toFixed(1) + 'px');
      });
    }
    $$('.fx.chars').forEach(splitChars);
    $$('.verse.split').forEach((el) => splitWords(el));
    $$('.whisper').forEach((el) => splitWords(el));
    if (els.amnText) splitWords(els.amnText);
    S.amnWords = els.amnText ? $$('.w', els.amnText) : [];
    $$('li', els.components).forEach((li, i) => li.style.setProperty('--i', i));
    if (els.today) {
      try { els.today.textContent = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()); }
      catch (e) { els.today.textContent = new Date().toLocaleDateString(); }
      els.today.setAttribute('datetime', new Date().toISOString().slice(0, 10));
    }

    buildBlister();
    setupConfusion();
    setupRelease();
    setupLoupe();

    /* révélations */
    $$('[data-reveal]').forEach((el) => { if (io) io.observe(el); else el.classList.add('is-in'); });

    /* entrées */
    els.gateSound.addEventListener('click', () => openGate(true));
    els.gateMute.addEventListener('click', () => openGate(false));
    els.swallow.addEventListener('click', () => start(false));
    els.sound.addEventListener('click', () => {
      const m = !AU.muted;
      AU.setMuted(m);
      if (!m) AU.start();
      syncSound();
    });
    els.reread.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }));
    $$('a[href^="#s"]').forEach((a) => a.addEventListener('click', (e) => {
      const el = document.getElementById(a.getAttribute('href').slice(1));
      if (!el) return;
      e.preventDefault();
      if (S.started) el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    }));

    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') S.mouse.moved = true;
      S.mouse.x = e.clientX; S.mouse.y = e.clientY;
      S.mouse.nx = e.clientX / innerWidth; S.mouse.ny = 1 - e.clientY / innerHeight;
    }, { passive: true });

    /* verrou avant d’avaler */
    const lockKeys = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '];
    addEventListener('wheel', (e) => { if (!S.started) e.preventDefault(); }, { passive: false });
    addEventListener('touchmove', (e) => { if (!S.started) e.preventDefault(); }, { passive: false });
    addEventListener('keydown', (e) => {
      if (!S.started && lockKeys.includes(e.key) && !(e.target.closest && e.target.closest('button, input'))) e.preventDefault();
    });

    /* l’œuvre s’ennuie de toi */
    const baseTitle = document.title;
    let titleT = 0;
    document.addEventListener('visibilitychange', () => {
      clearTimeout(titleT);
      if (document.hidden) {
        if (S.started) document.title = 'reviens.';
        AU.suspend();
      } else {
        if (S.started) { document.title = 'te revoilà.'; titleT = setTimeout(() => { document.title = baseTitle; }, 2400); }
        AU.resume();
        S.last = performance.now();
      }
    });

    addEventListener('resize', remeasure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
    if ('ResizeObserver' in window) new ResizeObserver(remeasure).observe(main);
    remeasure();

    console.log('%cTu lis même la console.', 'font: italic 300 22px Fraunces, Georgia, serif; color: #c4bcff');
    console.log('%cPersonne ne lit la console. Prends soin de toi. — 3114 · 0 800 23 13 13', 'font: 12px "IBM Plex Mono", monospace; color: #9a9a9a');

    if (DEBUG) { if (document.readyState === 'complete') debug(); else addEventListener('load', debug); }
    else setTimeout(() => { try { els.gateSound.focus({ preventScroll: true }); } catch (e) { /* rien */ } }, 60);

    S.last = performance.now();
    requestAnimationFrame(frame);
  }

  /* capture d’états : ?at=section:fraction&dose=n&effect=x */
  function debug() {
    const at = params.get('at') || 's1:0';
    root.classList.add('no-anim');
    if (at === 'gate') { AU.setMuted(true); for (let i = 0; i < 4; i++) step(0.016); if (params.has('snap')) snapshot(); return; }
    if (params.has('og')) root.classList.add('og');
    els.gate.style.display = 'none';
    S.gateOpen = true; S.gateAt = -100;
    root.classList.add('gate-open');
    AU.setMuted(true);
    S.instant = true;
    const parts = at.split(':');
    if (parts[0] === 'intro') {
      els.swallow.classList.add('is-ready');
      Thoughts.force(1);
      for (let i = 0, n = Thoughts.cap(); i < n; i++) Thoughts.spawn(true);
      step(0.016);
      if (params.has('snap')) snapshot();
      return;
    }
    start(true);
    $$('[data-reveal]').forEach((el) => { el.classList.add('is-in'); if (io) io.unobserve(el); });
    if (params.get('reveal') !== '0') $$('[data-reveal]').forEach(onReveal);
    const dose = parseInt(params.get('dose') || '0', 10);
    for (let i = 0; i < dose; i++) pop(i, true, true);
    B.effect = parseFloat(params.get('effect') || '0');
    if (params.has('mx')) { S.mouse.moved = true; S.mouse.x = innerWidth * parseFloat(params.get('mx')); S.mouse.y = innerHeight * parseFloat(params.get('my') || '0.5'); }
    remeasure();
    const el = document.getElementById(parts[0]);
    if (el) window.scrollTo(0, absTop(el) + el.offsetHeight * parseFloat(parts[1] || '0'));
    for (let i = 0; i < 4; i++) step(0.016);
    if (params.has('snap')) snapshot();
  }
  /* les captures headless ne voient pas le WebGL : on le recopie dans une image */
  function snapshot() {
    const c = $('#gl');
    if (!GL.ok || !c) return;
    S.t += 6; step(0.016);
    const img = new Image();
    img.src = c.toDataURL('image/png');
    Object.assign(img.style, { position: 'fixed', left: 0, top: 0, width: '100vw', height: '100vh', zIndex: 0 });
    img.setAttribute('aria-hidden', 'true');
    body.insertBefore(img, body.firstChild);
    c.style.visibility = 'hidden';
    console.log('[xan] snap', JSON.stringify(S.cur), 'scrollY', scrollY);
  }

  init();
})();
