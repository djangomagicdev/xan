/* xan — le son (Web Audio, aucun fichier)
   nappes d’accords par lieu · le curseur joue juste · boîte à 118 bpm · cœur
   portières, ascenseur, eau qui coule · vibreur · respiration · oiseaux */
(function () {
  'use strict';

  var AC = window.AudioContext || window.webkitAudioContext;
  var noop = function () {};
  var A = {
    ready: false, muted: false,
    init: noop, setMuted: function (m) { A.muted = m; }, mood: noop, note: noop, flash: noop, bubble: noop,
    gulp: noop, swallow: noop, thump: noop, blackout: noop, sfx: noop, breath: noop, fadeOut: noop,
    tol: noop, suspend: noop, resume: noop
  };
  window.XAU = A;
  if (!AC) return;

  var LEVEL = 0.8;
  var ctx, master, muff, comp, verb, verbG, noiseBuf;
  var padF, padG, padDuck, beatG, beatF, bedSrc, bedF, bedG, bedLfoG, tinO, tinG, noteG, brF, brG;
  var voices = [];
  var cur = null, curName = '', tolV = 0, dark = false;
  var nextChord = 0, chordI = 0, nextStep = 0, stepN = 0, nextAmb = 0, nextKey = 0, timer = 0, kicks = [];

  var m2f = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (a) { return a[(Math.random() * a.length) | 0]; };

  var CH_D = [[50, 57, 61, 64, 66], [47, 54, 57, 61, 62], [43, 50, 54, 59, 64], [45, 52, 57, 59, 61]];
  var CH_FS = [[42, 49, 52, 56, 57], [38, 45, 49, 52, 54], [45, 52, 56, 59, 61], [40, 47, 49, 54, 56]];
  var CH_A = [[45, 52, 56, 59, 64], [42, 49, 52, 57, 59]];
  var CH_E = [[40, 47, 50, 54, 57], [36, 43, 47, 50, 54]];
  var CH_F = [[41, 48, 52, 55, 57], [38, 45, 48, 52, 53], [46, 53, 57, 60, 62]];
  var P_D = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83];
  var P_FS = [66, 69, 71, 73, 76, 78, 81, 83, 85, 88];
  var P_A = [69, 71, 73, 76, 78, 81, 83, 85, 88, 90];
  var P_E = [64, 67, 69, 71, 74, 76, 79, 81, 83, 86];
  var P_F = [65, 67, 69, 72, 74, 77, 79, 81, 84, 86];

  var MOODS = {
    gate:    { ch: [[50, 57, 61, 64, 69]], pad: 0.05, cut: 600, bed: 0.006, bedF: 800, bedT: 'lowpass', sc: P_D },
    anx:     { ch: [[49, 50, 56, 57, 63]], pad: 0.06, cut: 420, bed: 0.03, bedF: 3600, bedT: 'bandpass', tin: 0.0045, sc: P_D },
    rise:    { ch: CH_D, bar: 4.6, pad: 0.24, cut: 1600, bed: 0.006, bedF: 500, bedT: 'lowpass', sc: P_D },
    bar:     { ch: CH_D, bar: 4.2, pad: 0.14, cut: 1200, bed: 0.03, bedF: 650, bedT: 'bandpass', lfo: 1, sc: P_D, amb: 'glass', keys: 1 },
    club:    { ch: CH_FS, bar: 60 / 118 * 8, pad: 0.12, cut: 2400, bed: 0.012, bedF: 900, bedT: 'bandpass', beat: 1, beatF: 18000, bpm: 118, sc: P_FS },
    street:  { ch: CH_A, bar: 6.5, pad: 0.1, cut: 900, bed: 0.032, bedF: 1700, bedT: 'lowpass', beat: 0.6, beatF: 200, bpm: 118, sc: P_A, amb: 'car' },
    flat:    { ch: CH_E, bar: 7.5, pad: 0.13, cut: 760, det: 22, bed: 0.01, bedF: 5200, bedT: 'highpass', sc: P_E, amb: 'tv' },
    bath:    { ch: [[38, 45, 50, 57, 62]], pad: 0.15, cut: 420, bed: 0.022, bedF: 260, bedT: 'lowpass', muff: 380, sc: P_E, amb: 'drip' },
    grey:    { ch: [[40, 47, 52, 55, 59]], pad: 0.07, cut: 380, det: 30, bed: 0.01, bedF: 600, bedT: 'lowpass', sc: P_E },
    void:    { ch: null, pad: 0, bed: 0 },
    morning: { ch: null, pad: 0, bed: 0.02, bedF: 420, bedT: 'lowpass', tin: 0.0035, tinFade: 22, amb: 'city' },
    cold:    { ch: [[49, 50, 56, 57, 61]], pad: 0.07, cut: 460, bed: 0.026, bedF: 2600, bedT: 'bandpass', tin: 0.0025 },
    calm:    { ch: CH_F, bar: 8, pad: 0.13, cut: 1300, bed: 0.006, bedF: 900, bedT: 'lowpass', sc: P_F, amb: 'birds' }
  };

  function makeNoise(sec) {
    var len = (ctx.sampleRate * sec) | 0, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function makeImpulse(sec, decay) {
    var len = (ctx.sampleRate * sec) | 0, b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = b.getChannelData(c);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }
  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function pan(v, src) {
    if (!ctx.createStereoPanner) return src;
    var p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, v));
    src.connect(p); return p;
  }
  function osc(type, f) { var o = ctx.createOscillator(); o.type = type; o.frequency.value = f; return o; }
  function burst(t, dur, type, f, q, v, dest, rate) {
    var s = ctx.createBufferSource(); s.buffer = noiseBuf; if (rate) s.playbackRate.value = rate;
    var fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    var g = ctx.createGain(); env(g, t, Math.min(0.004, dur * 0.2), v, dur);
    s.connect(fl); fl.connect(g); g.connect(dest || master);
    s.start(t, Math.random() * 2, dur + 0.05);
    return g;
  }

  function voice(i) {
    var g = ctx.createGain(); g.gain.value = 0.085;
    var o1 = osc('sawtooth', 110); o1.detune.value = -7;
    var o2 = osc('triangle', 110); o2.detune.value = 6;
    o1.connect(g); o2.connect(g);
    pan((i % 2 ? 1 : -1) * (0.15 + 0.12 * i), g).connect(padF);
    var l = osc('sine', rnd(0.05, 0.14)), lg = ctx.createGain(); lg.gain.value = 0.03;
    l.connect(lg); lg.connect(g.gain);
    o1.start(); o2.start(); l.start();
    return { o1: o1, o2: o2 };
  }

  function build() {
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    muff = ctx.createBiquadFilter(); muff.type = 'lowpass'; muff.frequency.value = 20000; muff.Q.value = 0.5;
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.006; comp.release.value = 0.3;
    master.connect(muff); muff.connect(comp); comp.connect(ctx.destination);

    verb = ctx.createConvolver(); verb.buffer = makeImpulse(3.8, 2.4);
    verbG = ctx.createGain(); verbG.gain.value = 0.42;
    verb.connect(verbG); verbG.connect(master);
    noiseBuf = makeNoise(3);

    padF = ctx.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = 600; padF.Q.value = 0.6;
    padDuck = ctx.createGain(); padDuck.gain.value = 1;
    padG = ctx.createGain(); padG.gain.value = 0;
    padF.connect(padDuck); padDuck.connect(padG); padG.connect(master);
    var ps = ctx.createGain(); ps.gain.value = 0.5; padG.connect(ps); ps.connect(verb);
    var lfo = osc('sine', 0.06), lfoG = ctx.createGain(); lfoG.gain.value = 140;
    lfo.connect(lfoG); lfoG.connect(padF.frequency); lfo.start();
    for (var i = 0; i < 5; i++) voices.push(voice(i));

    beatF = ctx.createBiquadFilter(); beatF.type = 'lowpass'; beatF.frequency.value = 18000;
    beatG = ctx.createGain(); beatG.gain.value = 0;
    beatF.connect(beatG); beatG.connect(master);

    bedSrc = ctx.createBufferSource(); bedSrc.buffer = noiseBuf; bedSrc.loop = true;
    bedF = ctx.createBiquadFilter(); bedF.type = 'lowpass'; bedF.frequency.value = 600; bedF.Q.value = 0.7;
    bedG = ctx.createGain(); bedG.gain.value = 0;
    bedSrc.connect(bedF); bedF.connect(bedG); bedG.connect(master); bedSrc.start();
    var bl = osc('sine', 0.23); bedLfoG = ctx.createGain(); bedLfoG.gain.value = 0;
    bl.connect(bedLfoG); bedLfoG.connect(bedG.gain); bl.start();

    tinO = osc('sine', 6200); tinG = ctx.createGain(); tinG.gain.value = 0;
    tinO.connect(tinG); tinG.connect(master); tinO.start();

    noteG = ctx.createGain(); noteG.gain.value = 1;
    noteG.connect(master);
    var ns = ctx.createGain(); ns.gain.value = 0.7; noteG.connect(ns); ns.connect(verb);

    var br = ctx.createBufferSource(); br.buffer = noiseBuf; br.loop = true;
    brF = ctx.createBiquadFilter(); brF.type = 'bandpass'; brF.frequency.value = 480; brF.Q.value = 0.9;
    brG = ctx.createGain(); brG.gain.value = 0;
    br.connect(brF); brF.connect(brG); brG.connect(master); brG.connect(verb); br.start();

    timer = setInterval(sched, 25);
  }

  /* ---------------- instruments ---------------- */
  function bell(t, f, v, p, dec) {
    var c = osc('sine', f), m = osc('sine', f * 3.5), mg = ctx.createGain();
    mg.gain.setValueAtTime(f * 1.6, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.4);
    m.connect(mg); mg.connect(c.frequency);
    var g = ctx.createGain(); env(g, t, 0.006, v, dec);
    c.connect(g); pan(p, g).connect(noteG);
    c.start(t); m.start(t); c.stop(t + dec + 0.1); m.stop(t + dec + 0.1);
  }
  function epiano(t, f, v, dur) {
    var c = osc('sine', f), m = osc('sine', f), mg = ctx.createGain();
    mg.gain.setValueAtTime(f * 2.2, t); mg.gain.exponentialRampToValueAtTime(f * 0.15, t + 0.9);
    m.connect(mg); mg.connect(c.frequency);
    var g = ctx.createGain(); env(g, t, 0.008, v, dur);
    var trem = osc('sine', 4.8), tg = ctx.createGain(); tg.gain.value = v * 0.25;
    trem.connect(tg); tg.connect(g.gain);
    c.connect(g); pan(rnd(-0.5, 0.5), g).connect(master);
    g.connect(verb);
    c.start(t); m.start(t); trem.start(t);
    c.stop(t + dur + 0.1); m.stop(t + dur + 0.1); trem.stop(t + dur + 0.1);
  }
  function kick(t, v) {
    var o = osc('sine', 150);
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
    var g = ctx.createGain(); env(g, t, 0.002, v, 0.34);
    o.connect(g); g.connect(beatF);
    o.start(t); o.stop(t + 0.4);
    burst(t, 0.012, 'highpass', 3000, 0.7, v * 0.12, beatF);
    padDuck.gain.cancelScheduledValues(t);
    padDuck.gain.setValueAtTime(0.35, t);
    padDuck.gain.setTargetAtTime(1, t + 0.04, 0.12);
    kicks.push(t); if (kicks.length > 8) kicks.shift();
  }
  function hat(t, v, open) { burst(t, open ? 0.09 : 0.03, 'highpass', 7600, 0.8, v, beatF); }
  function clap(t, v) {
    for (var k = 0; k < 3; k++) burst(t + k * 0.011, 0.02, 'bandpass', 1500, 1.4, v, beatF);
    burst(t + 0.033, 0.14, 'bandpass', 1300, 1.0, v * 0.6, beatF);
  }
  function bassNote(t, f, v, dur) {
    var o = osc('sawtooth', f), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 6;
    lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(180, t + dur);
    var g = ctx.createGain(); env(g, t, 0.006, v, dur);
    o.connect(lp); lp.connect(g); g.connect(beatF);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function thud(t, f, v, len) {
    var o = osc('triangle', f * 1.7);
    o.frequency.setValueAtTime(f * 1.7, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    o.frequency.exponentialRampToValueAtTime(f * 0.7, t + len);
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 360;
    var g = ctx.createGain(); env(g, t, 0.008, v, len);
    o.connect(lp); lp.connect(g); g.connect(master);
    o.start(t); o.stop(t + len + 0.1);
  }
  function gulp(t, v) {
    var o = osc('sine', 260);
    o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.2);
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    var g = ctx.createGain(); env(g, t, 0.01, v, 0.22);
    o.connect(lp); lp.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.35);
  }
  function swell(t, notes, v, len) {
    notes.forEach(function (m, i) {
      var o = osc(i % 2 ? 'sine' : 'triangle', m2f(m));
      o.detune.value = (Math.random() - 0.5) * 50 * tolV;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + len * 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g);
      var out = pan((i - (notes.length - 1) / 2) * 0.35, g);
      out.connect(master); out.connect(verb);
      o.start(t); o.stop(t + len + 0.1);
    });
  }
  function clink(t) {
    var f = rnd(2400, 4200), p = rnd(-0.8, 0.8);
    [1, 2.76].forEach(function (k, i) {
      var o = osc('sine', f * k), g = ctx.createGain();
      env(g, t, 0.002, i ? 0.006 : 0.014, 0.35);
      o.connect(g); var out = pan(p, g); out.connect(master); out.connect(verb);
      o.start(t); o.stop(t + 0.5);
    });
  }
  function chirp(t) {
    var n = 2 + ((Math.random() * 4) | 0), base = rnd(2600, 3800), p = rnd(-0.9, 0.9);
    for (var k = 0; k < n; k++) {
      var tt = t + k * rnd(0.09, 0.16), o = osc('sine', base), g = ctx.createGain();
      o.frequency.setValueAtTime(base * 0.8, tt);
      o.frequency.exponentialRampToValueAtTime(base * 1.35, tt + 0.05);
      o.frequency.exponentialRampToValueAtTime(base, tt + 0.09);
      env(g, tt, 0.006, 0.012, 0.09);
      o.connect(g); var out = pan(p, g); out.connect(master); out.connect(verb);
      o.start(tt); o.stop(tt + 0.14);
    }
  }
  function drip(t) {
    var o = osc('sine', 1400), g = ctx.createGain();
    o.frequency.setValueAtTime(rnd(1200, 1700), t); o.frequency.exponentialRampToValueAtTime(420, t + 0.07);
    env(g, t, 0.002, 0.03, 0.12);
    o.connect(g); var out = pan(rnd(-0.6, 0.6), g); out.connect(master); out.connect(verb);
    o.start(t); o.stop(t + 0.2);
  }
  function carPass(t) {
    var s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
    f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(900, t + 1.6); f.frequency.linearRampToValueAtTime(260, t + 3.4);
    var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 1.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
    s.connect(f); f.connect(g);
    var out = g;
    if (ctx.createStereoPanner) {
      var p = ctx.createStereoPanner(); var d = Math.random() < 0.5 ? 1 : -1;
      p.pan.setValueAtTime(-0.9 * d, t); p.pan.linearRampToValueAtTime(0.9 * d, t + 3.4);
      g.connect(p); out = p;
    }
    out.connect(master);
    s.start(t); s.stop(t + 3.6);
  }

  /* ---------------- séquenceur ---------------- */
  function applyChord(i, t) {
    if (!cur || !cur.ch) return;
    var ch = cur.ch[i % cur.ch.length], det = (cur.det || 0) + tolV * 26;
    voices.forEach(function (v, k) {
      var f = m2f(ch[k]);
      v.o1.frequency.setTargetAtTime(f, t, 0.35);
      v.o2.frequency.setTargetAtTime(f * (curName === 'calm' ? 2 : 1), t, 0.35);
      v.o1.detune.setTargetAtTime(-7 + (Math.random() - 0.5) * det, t, 0.4);
      v.o2.detune.setTargetAtTime(6 + (Math.random() - 0.5) * det, t, 0.4);
    });
    if (cur.keys && !dark) {
      ch.forEach(function (m, k) { if (k) epiano(t + k * 0.03, m2f(m + 12), 0.03 * (1 - tolV * 0.5), 2.6); });
    }
  }

  function sched() {
    if (!A.ready || ctx.state !== 'running' || !cur) return;
    var now = ctx.currentTime, ahead = now + 0.12;

    if (cur.ch && cur.bar) {
      if (nextChord < now) nextChord = now;
      while (nextChord < ahead) { applyChord(chordI, nextChord); chordI++; nextChord += cur.bar; }
    }
    if (cur.bpm) {
      var step = 60 / cur.bpm / 4;
      if (nextStep < now) { nextStep = now + 0.02; }
      while (nextStep < ahead) {
        var s = stepN % 16, t = nextStep;
        if (s % 4 === 0) kick(t, 0.9);
        if (s % 4 === 2) hat(t, 0.05, true);
        if (s % 2 === 1) hat(t, 0.018, false);
        if (s === 4 || s === 12) clap(t, 0.1);
        if (s % 4 === 2 && cur.ch) {
          var root = cur.ch[(chordI + cur.ch.length - 1) % cur.ch.length][0];
          bassNote(t, m2f(root + 12), 0.16, step * 1.6);
        }
        stepN++; nextStep += step;
      }
    }
    if (cur.keys) {
      if (nextKey < now) nextKey = now + rnd(0.6, 1.6);
      while (nextKey < ahead) {
        if (!dark && cur.sc && Math.random() < 0.55) epiano(nextKey, m2f(pick(cur.sc)), 0.026 * (1 - tolV * 0.5), 2.2);
        nextKey += rnd(0.7, 1.9);
      }
    }
    if (cur.amb) {
      if (nextAmb < now) nextAmb = now + rnd(0.5, 2);
      while (nextAmb < ahead) {
        if (!dark) {
          if (cur.amb === 'glass') { clink(nextAmb); nextAmb += rnd(1.2, 4.5); }
          else if (cur.amb === 'birds') { chirp(nextAmb); nextAmb += rnd(0.8, 3.4); }
          else if (cur.amb === 'drip') { drip(nextAmb); nextAmb += rnd(0.9, 3.2); }
          else if (cur.amb === 'car') { carPass(nextAmb); nextAmb += rnd(5, 11); }
          else if (cur.amb === 'tv') { burst(nextAmb, rnd(0.1, 0.5), 'highpass', 4000, 0.5, 0.012); nextAmb += rnd(2, 6); }
          else if (cur.amb === 'city') { carPass(nextAmb); nextAmb += rnd(8, 18); }
          else nextAmb += 1;
        } else nextAmb += 0.5;
      }
    }
  }

  function target(p, v, tc) { p.cancelScheduledValues(ctx.currentTime); p.setTargetAtTime(v, ctx.currentTime, tc); }
  function level() { return A.muted ? 0 : LEVEL; }

  /* ---------------- API ---------------- */
  A.init = function (muted) {
    A.muted = !!muted;
    if (!A.ready) {
      try { build(); A.ready = true; } catch (e) { console.warn('[xan] audio :', e); return; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    target(master.gain, level(), 0.6);
  };
  A.setMuted = function (m) {
    A.muted = m;
    if (!A.ready) return;
    if (!m && ctx.state === 'suspended') ctx.resume();
    target(master.gain, dark ? level() * 0.15 : level(), 0.2);
  };
  A.suspend = function () { if (A.ready && ctx.state === 'running') ctx.suspend(); };
  A.resume = function () { if (A.ready && ctx.state === 'suspended') ctx.resume(); };

  A.mood = function (name) {
    if (!A.ready || !MOODS[name]) return;
    var m = MOODS[name], now = ctx.currentTime;
    var prev = cur;
    cur = m; curName = name;
    dark = false;
    target(master.gain, level(), 0.5);
    target(padG.gain, (m.pad || 0) * (1 - tolV * 0.45), m.pad ? 0.9 : 0.4);
    if (m.cut) target(padF.frequency, m.cut * (1 - tolV * 0.4), 0.8);
    target(beatG.gain, m.beat || 0, 0.5);
    if (m.beatF) target(beatF.frequency, m.beatF, 0.6);
    target(bedG.gain, m.bed || 0, 0.8);
    target(bedLfoG.gain, m.lfo ? (m.bed || 0) * 0.5 : 0, 0.8);
    if (m.bedT) bedF.type = m.bedT;
    if (m.bedF) target(bedF.frequency, m.bedF, 0.8);
    target(muff.frequency, m.muff || 20000, m.muff ? 0.6 : 1.2);
    tinG.gain.cancelScheduledValues(now);
    tinG.gain.setTargetAtTime(m.tin || 0, now, 0.8);
    if (m.tinFade) tinG.gain.setTargetAtTime(0, now + 4, m.tinFade / 3);
    if (m.ch && (!m.bar || prev !== m)) { chordI = 0; applyChord(0, now + 0.02); chordI = 1; nextChord = now + (m.bar || 999); }
    if (m.bpm && !(prev && prev.bpm)) { nextStep = now + 0.05; stepN = 0; }
    nextAmb = now + rnd(0.6, 2);
  };

  A.tol = function (v) { tolV = Math.max(0, Math.min(1, v)); };

  /* pour que l’image batte avec la grosse caisse */
  A.kickAge = function () {
    if (!A.ready || !cur || !cur.bpm || dark || ctx.state !== 'running') return -1;
    var now = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0), last = -1;
    for (var i = 0; i < kicks.length; i++) if (kicks[i] <= now) last = kicks[i];
    return last < 0 ? -1 : now - last;
  };

  A.note = function (i, vel, p) {
    if (!A.ready || !cur || !cur.sc || dark) return;
    var sc = cur.sc, m = sc[Math.max(0, Math.min(sc.length - 1, i))];
    var f = m2f(m) * (1 + (Math.random() - 0.5) * 0.02 * tolV) * (curName === 'bath' ? 0.5 : 1);
    var v = (0.025 + 0.06 * vel) * (1 - tolV * 0.55);
    bell(ctx.currentTime + 0.005, f, v, p, curName === 'bath' ? 3.2 : 1.6 + vel);
  };

  A.flash = function (i) {
    if (!A.ready || dark) return;
    var t = ctx.currentTime + 0.004;
    burst(t, 0.008, 'highpass', 2500, 0.7, 0.16);
    burst(t + 0.05, 0.012, 'highpass', 1800, 0.7, 0.1);
    var s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.7;
    var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05 * (1 - tolV * 0.7), t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    s.connect(f); f.connect(g); g.connect(master); g.connect(verb);
    s.start(t, Math.random() * 2); s.stop(t + 1.6);
    if (cur && cur.sc) {
      var sc = cur.sc, b = Math.max(0, Math.min(sc.length - 5, i | 0));
      [0, 2, 4].forEach(function (k, n) { bell(t + 0.06 + n * 0.07, m2f(sc[b + k] + 12), 0.03 * (1 - tolV * 0.6), (n - 1) * 0.5, 1.4); });
    }
  };

  A.bubble = function () {
    if (!A.ready) return;
    var t = ctx.currentTime + 0.01, o = osc('sine', 300), g = ctx.createGain();
    o.frequency.setValueAtTime(rnd(220, 320), t); o.frequency.exponentialRampToValueAtTime(rnd(600, 900), t + 0.08);
    env(g, t, 0.004, 0.05, 0.1);
    o.connect(g); g.connect(master); g.connect(verb);
    o.start(t); o.stop(t + 0.16);
  };

  A.gulp = function () { if (A.ready) gulp(ctx.currentTime + 0.05, 0.5); };

  A.swallow = function (k) {
    if (!A.ready) return;
    k = k == null ? 1 : k;
    var t = ctx.currentTime + 0.05;
    var o = osc('sine', 40), g = ctx.createGain();
    o.frequency.setValueAtTime(30, t); o.frequency.exponentialRampToValueAtTime(55, t + 2.5);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35 * k, t + 1.8); g.gain.exponentialRampToValueAtTime(0.0001, t + 5);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 5.2);
    var s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    var f = ctx.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(160, t); f.frequency.exponentialRampToValueAtTime(4800 * k + 400, t + 2.4); f.frequency.exponentialRampToValueAtTime(240, t + 5.4);
    var ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.09 * k, t + 2.2); ng.gain.exponentialRampToValueAtTime(0.0001, t + 5.6);
    s.connect(f); f.connect(ng); ng.connect(master); ng.connect(verb);
    s.start(t); s.stop(t + 6);
    swell(t + 0.7, [62, 69, 73, 76, 81], 0.045 * k, 5);
  };

  A.thump = function (vol) {
    if (!A.ready || vol < 0.02 || ctx.state !== 'running') return;
    var t = ctx.currentTime + 0.01;
    thud(t, 56, 0.6 * vol, 0.26);
    thud(t + 0.17, 64, 0.38 * vol, 0.24);
  };

  /* le trou noir : tout s’éteint d’un coup, la musique continue sans toi */
  A.blackout = function (on) {
    if (!A.ready) return;
    var now = ctx.currentTime;
    dark = !!on;
    if (on) {
      master.gain.cancelScheduledValues(now); master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(level() * 0.15, now + 0.06);
      muff.frequency.cancelScheduledValues(now); muff.frequency.setValueAtTime(muff.frequency.value, now);
      muff.frequency.exponentialRampToValueAtTime(160, now + 0.05);
    } else {
      target(master.gain, level(), 0.6);
      target(muff.frequency, (cur && cur.muff) || 20000, 0.5);
    }
  };

  A.fadeOut = function (sec) {
    if (!A.ready) return;
    var now = ctx.currentTime;
    master.gain.cancelScheduledValues(now); master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0.0001, now + sec);
  };

  A.sfx = function (name) {
    if (!A.ready) return;
    var t = ctx.currentTime + 0.01, o, g, s, f;
    var dest = master;
    if (name === 'buzz') {
      [0, 0.5].forEach(function (d) {
        var b = osc('sawtooth', 150), am = osc('square', 30), ag = ctx.createGain(), lp = ctx.createBiquadFilter(), bg = ctx.createGain();
        ag.gain.value = 0.5; am.connect(ag); ag.connect(bg.gain);
        lp.type = 'lowpass'; lp.frequency.value = 700;
        bg.gain.setValueAtTime(0, t + d); bg.gain.linearRampToValueAtTime(0.16, t + d + 0.02);
        bg.gain.setValueAtTime(0.16, t + d + 0.34); bg.gain.linearRampToValueAtTime(0, t + d + 0.38);
        b.connect(lp); lp.connect(bg); bg.connect(dest);
        b.start(t + d); am.start(t + d); b.stop(t + d + 0.4); am.stop(t + d + 0.4);
      });
    } else if (name === 'type') {
      burst(t, 0.012, 'bandpass', rnd(2200, 3400), 3, 0.06);
    } else if (name === 'send') {
      s = ctx.createBufferSource(); s.buffer = noiseBuf;
      f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2;
      f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(3600, t + 0.3);
      g = ctx.createGain(); env(g, t, 0.05, 0.08, 0.3);
      s.connect(f); f.connect(g); g.connect(dest); g.connect(verb);
      s.start(t, 0, 0.5);
    } else if (name === 'notif') {
      o = osc('sine', rnd(1150, 1300)); g = ctx.createGain(); env(g, t, 0.003, 0.025, 0.08);
      o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.12);
    } else if (name === 'msg') {
      [1046.5, 1568].forEach(function (fr, i) {
        var oo = osc('sine', fr), gg = ctx.createGain(); env(gg, t + i * 0.08, 0.004, 0.035, 0.2);
        oo.connect(gg); gg.connect(dest); oo.start(t + i * 0.08); oo.stop(t + i * 0.08 + 0.3);
      });
    } else if (name === 'open') {
      burst(t, 0.02, 'bandpass', 1800, 2, 0.05);
    } else if (name === 'door') {
      burst(t, 0.25, 'lowpass', 180, 0.9, 0.5);
      burst(t + 0.02, 0.03, 'bandpass', 2600, 4, 0.08);
    } else if (name === 'engine') {
      o = osc('sawtooth', 38); var o2 = osc('sawtooth', 76.5);
      f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160;
      g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
      o.connect(f); o2.connect(f); f.connect(g); g.connect(dest);
      o.start(t); o2.start(t); o.stop(t + 2.7); o2.stop(t + 2.7);
    } else if (name === 'ding') {
      [[1318.5, 0], [1046.5, 0.32]].forEach(function (x) {
        var oo = osc('sine', x[0]), gg = ctx.createGain(); env(gg, t + x[1], 0.004, 0.06, 1.4);
        oo.connect(gg); gg.connect(dest); gg.connect(verb); oo.start(t + x[1]); oo.stop(t + x[1] + 1.5);
      });
    } else if (name === 'water') {
      s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 0.5;
      var lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 3000;
      g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.6);
      g.gain.setValueAtTime(0.07, t + 2.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.6);
      s.connect(f); f.connect(lp2); lp2.connect(g); g.connect(dest); g.connect(verb);
      s.start(t); s.stop(t + 3.8);
    } else if (name === 'laugh') {
      for (var k = 0; k < 5; k++) {
        var tt = t + k * rnd(0.12, 0.18);
        var lo = osc('sawtooth', rnd(240, 320)), lf = ctx.createBiquadFilter(), lg = ctx.createGain();
        lf.type = 'bandpass'; lf.frequency.value = rnd(700, 1100); lf.Q.value = 3;
        env(lg, tt, 0.02, 0.025, 0.1);
        lo.connect(lf); lf.connect(lg); lg.connect(dest); lg.connect(verb);
        lo.start(tt); lo.stop(tt + 0.16);
      }
    }
  };

  A.breath = function (ph) {
    if (!A.ready) return;
    var t = ctx.currentTime;
    brG.gain.cancelScheduledValues(t); brF.frequency.cancelScheduledValues(t);
    brG.gain.setValueAtTime(brG.gain.value, t); brF.frequency.setValueAtTime(brF.frequency.value, t);
    if (ph === 0) { brG.gain.linearRampToValueAtTime(0.08, t + 3.6); brF.frequency.linearRampToValueAtTime(1100, t + 4); }
    else if (ph === 2) { brG.gain.linearRampToValueAtTime(0.06, t + 0.5); brG.gain.linearRampToValueAtTime(0.0, t + 5); brF.frequency.linearRampToValueAtTime(360, t + 5); }
    else { brG.gain.linearRampToValueAtTime(0, t + 0.6); }
  };
})();
