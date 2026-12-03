/* xan — bande-son générative (Web Audio, aucun fichier)
   cœur · nappe · boîte à musique · horloge · souffle · grésillements */
(function () {
  'use strict';

  var AC = window.AudioContext || window.webkitAudioContext;
  var noop = function () {};
  var A = {
    ready: false, muted: false,
    start: noop, set: noop, thump: noop, pop: noop, swallow: noop, chime: noop,
    breath: noop, cut: noop, empty: noop, ping: noop, setMuted: function (m) { A.muted = m; },
    suspend: noop, resume: noop
  };
  window.XAU = A;
  if (!AC) return;

  var LEVEL = 0.82;
  var ctx, master, verb, noiseBuf;
  var padF, padDry, padWet, padG, voices = [];
  var airF, airG, waveG, tinG, brF, brG;
  var st = { anx: 1, calm: 0, glitch: 0, depr: 0, dawn: 0, tol: 0 };
  var chord = '', lastSet = 0, holdUntil = 0, timer = 0;
  var nextBell = 0, nextNote = 0, nextTick = 0, tickOdd = false, nextGl = 0, lastPing = 0;

  var CH = {
    anx:  [65.41, 69.30, 92.50, 98.00, 138.59, 146.83],
    calm: [69.30, 103.83, 130.81, 174.61, 233.08, 311.13],
    depr: [58.27, 87.31, 116.54, 138.59, 174.61, 261.63],
    dawn: [87.31, 130.81, 174.61, 220.00, 261.63, 392.00]
  };
  var BELL_CALM = [554.37, 622.25, 698.46, 830.61, 932.33, 1108.73, 1244.51, 1396.91];
  var BELL_DAWN = [523.25, 587.33, 698.46, 783.99, 880.00, 1046.50, 1174.66];
  var MINOR = [233.08, 277.18, 311.13, 349.23, 415.30, 466.16];

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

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
  function makeCurve(k) {
    var n = 1024, c = new Float32Array(n);
    for (var i = 0; i < n; i++) { var x = i * 2 / n - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); }
    return c;
  }
  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function panner(v) {
    if (!ctx.createStereoPanner) return null;
    var p = ctx.createStereoPanner(); p.pan.value = v; return p;
  }

  function voice(f, i) {
    var g = ctx.createGain(); g.gain.value = 0.11;
    var o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = f; o1.detune.value = -7;
    var o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f; o2.detune.value = 6;
    o1.connect(g); o2.connect(g);
    var p = panner((i % 2 ? 1 : -1) * (0.18 + 0.11 * i));
    if (p) { g.connect(p); p.connect(padF); } else g.connect(padF);
    var l = ctx.createOscillator(); l.frequency.value = rnd(0.04, 0.13);
    var lg = ctx.createGain(); lg.gain.value = 0.045;
    l.connect(lg); lg.connect(g.gain);
    o1.start(); o2.start(); l.start();
    return { o1: o1, o2: o2 };
  }

  function build() {
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 3.2;
    comp.attack.value = 0.008; comp.release.value = 0.35;
    master.connect(comp); comp.connect(ctx.destination);

    verb = ctx.createConvolver(); verb.buffer = makeImpulse(4.2, 2.6);
    var wet = ctx.createGain(); wet.gain.value = 0.45;
    verb.connect(wet); wet.connect(master);
    noiseBuf = makeNoise(2.5);

    /* nappe : 6 voix, filtre, distorsion dosée par le sevrage */
    padF = ctx.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = 300; padF.Q.value = 0.7;
    padG = ctx.createGain(); padG.gain.value = 0;
    padDry = ctx.createGain(); padDry.gain.value = 1;
    padWet = ctx.createGain(); padWet.gain.value = 0;
    var drive = ctx.createGain(); drive.gain.value = 4;
    var shaper = ctx.createWaveShaper(); shaper.curve = makeCurve(30); shaper.oversample = '2x';
    padF.connect(padDry); padDry.connect(padG);
    padF.connect(drive); drive.connect(shaper); shaper.connect(padWet); padWet.connect(padG);
    padG.connect(master);
    var send = ctx.createGain(); send.gain.value = 0.55; padG.connect(send); send.connect(verb);
    var lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    var lfoG = ctx.createGain(); lfoG.gain.value = 160;
    lfo.connect(lfoG); lfoG.connect(padF.frequency); lfo.start();
    CH.anx.forEach(function (f, i) { voices.push(voice(f, i)); });
    chord = 'anx';

    /* souffle de fond (sifflement, vagues, vent) */
    var air = ctx.createBufferSource(); air.buffer = noiseBuf; air.loop = true;
    airF = ctx.createBiquadFilter(); airF.type = 'bandpass'; airF.frequency.value = 3000; airF.Q.value = 0.6;
    airG = ctx.createGain(); airG.gain.value = 0;
    air.connect(airF); airF.connect(airG); airG.connect(master); air.start();
    var wave = ctx.createOscillator(); wave.frequency.value = 0.09;
    waveG = ctx.createGain(); waveG.gain.value = 0;
    wave.connect(waveG); waveG.connect(airG.gain); wave.start();

    /* acouphène */
    var tin = ctx.createOscillator(); tin.type = 'sine'; tin.frequency.value = 5400;
    tinG = ctx.createGain(); tinG.gain.value = 0;
    tin.connect(tinG); tinG.connect(master); tin.start();

    /* respiration guidée */
    var br = ctx.createBufferSource(); br.buffer = noiseBuf; br.loop = true;
    brF = ctx.createBiquadFilter(); brF.type = 'bandpass'; brF.frequency.value = 480; brF.Q.value = 0.9;
    brG = ctx.createGain(); brG.gain.value = 0;
    br.connect(brF); brF.connect(brG); brG.connect(master); brG.connect(verb); br.start();

    timer = setInterval(sched, 40);
  }

  /* ---------- instruments ---------- */
  function bell(t, f, vol, tol, long) {
    var g = ctx.createGain();
    var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.03 * tol);
    var o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 2.76;
    var g2 = ctx.createGain(); g2.gain.value = 0.16;
    o.connect(g); o2.connect(g2); g2.connect(g);
    var d = long ? 3.6 : 2.2;
    env(g, t, 0.004, vol, d);
    var p = panner(rnd(-0.8, 0.8)), out = g;
    if (p) { g.connect(p); out = p; }
    out.connect(master); out.connect(verb);
    o.start(t); o2.start(t); o.stop(t + d + 0.2); o2.stop(t + d + 0.2);
  }
  function piano(t, f, vol) {
    var g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1400;
    [1, 2, 3].forEach(function (h, k) {
      var o = ctx.createOscillator(); o.type = k ? 'sine' : 'triangle'; o.frequency.value = f * h;
      var gg = ctx.createGain(); gg.gain.value = [1, 0.32, 0.1][k];
      o.connect(gg); gg.connect(lp); o.start(t); o.stop(t + 4.4);
    });
    lp.connect(g); env(g, t, 0.012, vol, 4.2);
    g.connect(master); g.connect(verb);
  }
  function tick(t, odd, vol) {
    var s = ctx.createBufferSource(); s.buffer = noiseBuf;
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = odd ? 2100 : 2900; f.Q.value = 7;
    var g = ctx.createGain(); env(g, t, 0.001, vol, 0.03);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random() * 2, 0.06);
  }
  function stutter(t, gl) {
    var s = ctx.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = rnd(0.3, 2.2);
    var f = ctx.createBiquadFilter(); f.type = Math.random() < 0.5 ? 'highpass' : 'bandpass';
    f.frequency.value = rnd(400, 6400); f.Q.value = rnd(2, 10);
    var g = ctx.createGain(), d = rnd(0.015, 0.085), v = 0.05 + 0.11 * gl;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.002);
    g.gain.setValueAtTime(v, t + d); g.gain.linearRampToValueAtTime(0, t + d + 0.004);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random() * 2, d + 0.01);
  }
  function thud(t, f, v, len) {
    var o = ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(f * 1.7, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    o.frequency.exponentialRampToValueAtTime(f * 0.7, t + len);
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    var g = ctx.createGain(); env(g, t, 0.008, v, len);
    o.connect(lp); lp.connect(g); g.connect(master);
    o.start(t); o.stop(t + len + 0.1);
  }
  function gulp(t, v) {
    var o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.2);
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    var g = ctx.createGain(); env(g, t, 0.01, v, 0.22);
    o.connect(lp); lp.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.35);
  }
  function swell(t, amount, tol) {
    [277.18, 349.23, 415.30, 523.25].forEach(function (f, i) {
      var o = ctx.createOscillator(); o.type = i % 2 ? 'sine' : 'triangle';
      o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 60 * tol;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.05 * amount), t + 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);
      var p = panner((i - 1.5) * 0.4), out = g;
      o.connect(g);
      if (p) { g.connect(p); out = p; }
      out.connect(master); out.connect(verb);
      o.start(t); o.stop(t + 3.6);
    });
  }

  /* ---------- séquenceur ---------- */
  function sched() {
    if (!A.ready || ctx.state !== 'running') return;
    var now = ctx.currentTime, ahead = now + 0.12;
    var calm = st.calm, dep = st.depr, dw = Math.min(1, st.dawn), gl = st.glitch;

    if (nextBell < now) nextBell = now;
    while (nextBell < ahead) {
      var pc = calm * (1 - dep) * (1 - gl), pd = dw;
      if (pc > 0.45 || pd > 0.5) {
        var sc = pd > 0.5 ? BELL_DAWN : BELL_CALM;
        var f = sc[(Math.random() * sc.length) | 0] * (Math.random() < 0.2 ? 0.5 : 1);
        bell(nextBell, f, 0.035 + 0.045 * Math.max(pc, pd) * (1 - st.tol * 0.6), st.tol, pd > 0.5);
        nextBell += rnd(0.45, 2.3) / Math.max(0.5, Math.max(pc, pd));
      } else nextBell += 0.5;
    }
    if (nextNote < now) nextNote = now;
    while (nextNote < ahead) {
      if (dep > 0.6 && dw < 0.4) { piano(nextNote, MINOR[(Math.random() * MINOR.length) | 0] * (Math.random() < 0.3 ? 0.5 : 1), 0.065 * dep); nextNote += rnd(2.8, 7.2); }
      else nextNote += 0.5;
    }
    if (nextTick < now) nextTick = Math.ceil(now);
    while (nextTick < ahead) {
      if (dep > 0.55 && dw < 0.5) tick(nextTick, tickOdd, 0.045 * dep);
      tickOdd = !tickOdd; nextTick += 1;
    }
    if (nextGl < now) nextGl = now;
    while (nextGl < ahead) {
      if (gl > 0.15) { stutter(nextGl, gl); nextGl += 0.04 + Math.random() * (0.5 - 0.42 * gl); }
      else nextGl += 0.25;
    }
  }

  /* ---------- API ---------- */
  A.start = function () {
    if (!A.ready) {
      try { build(); A.ready = true; } catch (e) { console.warn('[xan] audio :', e); return; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(A.muted ? 0 : LEVEL, ctx.currentTime, 0.8);
  };

  A.setMuted = function (m) {
    A.muted = m;
    if (!A.ready) return;
    if (!m && ctx.state === 'suspended') ctx.resume();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(m ? 0 : LEVEL, ctx.currentTime, 0.25);
  };
  A.suspend = function () { if (A.ready && ctx.state === 'running') ctx.suspend(); };
  A.resume = function () { if (A.ready && ctx.state === 'suspended') ctx.resume(); };

  A.set = function (s) {
    if (!A.ready) return;
    var now = ctx.currentTime;
    if (now < holdUntil || now - lastSet < 0.08) return;
    lastSet = now;
    st.anx = s.anx; st.calm = s.calm; st.glitch = s.glitch; st.depr = s.depr; st.dawn = s.dawn; st.tol = s.tol || 0;
    var calm = st.calm, anx = st.anx, dep = st.depr, gl = st.glitch;
    var dw = Math.min(1, st.dawn), late = clamp(st.dawn - 1, 0, 1);

    var name = 'anx';
    if (dw > 0.45) name = 'dawn'; else if (dep > 0.5) name = 'depr'; else if (calm > 0.38) name = 'calm';
    if (name !== chord) {
      chord = name;
      var fs = CH[name];
      voices.forEach(function (v, i) {
        v.o1.frequency.setTargetAtTime(fs[i], now, 0.9);
        v.o2.frequency.setTargetAtTime(fs[i] * (name === 'dawn' ? 2 : 1), now, 0.9);
      });
    }
    var det = gl * 45 + st.tol * 16;
    voices.forEach(function (v) {
      v.o1.detune.setTargetAtTime(-7 + (Math.random() - 0.5) * det, now, 0.05 + 0.25 * (1 - gl));
      v.o2.detune.setTargetAtTime(6 + (Math.random() - 0.5) * det, now, 0.12);
    });

    var padLevel = 0.07 * anx * (1 - calm) + 0.32 * calm * (1 - dep) + 0.2 * dep + 0.3 * dw + 0.1 * gl;
    padG.gain.setTargetAtTime(padLevel, now, 0.5);
    padF.frequency.setTargetAtTime(240 + 1300 * calm * (1 - dep) + 140 * dep + dw * (900 + 1800 * late) + gl * 900, now, 0.6);
    padWet.gain.setTargetAtTime(gl * 0.5, now, 0.2);
    padDry.gain.setTargetAtTime(1 - gl * 0.4, now, 0.2);

    airG.gain.setTargetAtTime(0.045 * anx * (1 - calm) + 0.03 * calm + 0.02 * dep + 0.03 * dw + 0.07 * gl, now, 0.6);
    waveG.gain.setTargetAtTime(0.022 * calm * (1 - dep), now, 1);
    airF.frequency.setTargetAtTime(200 + 3800 * anx * (1 - calm) + 520 * calm + 240 * dep + 900 * dw + 2200 * gl, now, 0.8);
    tinG.gain.setTargetAtTime(0.0045 * anx * (1 - calm) * (1 - dep) + 0.008 * gl, now, 0.6);
  };

  A.thump = function (vol) {
    if (!A.ready || vol < 0.03 || ctx.state !== 'running') return;
    var t = ctx.currentTime + 0.01;
    thud(t, 56, 0.62 * vol, 0.26);
    thud(t + 0.17, 64, 0.4 * vol, 0.24);
  };

  A.pop = function (n, tol, gain) {
    if (!A.ready) return;
    var t = ctx.currentTime + 0.005;
    for (var k = 0; k < 4; k++) {
      var s = ctx.createBufferSource(); s.buffer = noiseBuf;
      var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = rnd(1800, 6800); f.Q.value = 1.5;
      var g = ctx.createGain(), tt = t + k * 0.011 + Math.random() * 0.008;
      env(g, tt, 0.001, rnd(0.2, 0.36), rnd(0.03, 0.065));
      s.connect(f); f.connect(g); g.connect(master);
      s.start(tt, Math.random() * 2, 0.09);
    }
    var scale = [0, 2, 4, 7, 9], step = (n - 1) % 10;
    var semi = scale[step % 5] + 12 * Math.floor(step / 5);
    var f0 = 392 * Math.pow(2, semi / 12) * (1 - tol * 0.04 * Math.random());
    var o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0 * 2.4, t); o.frequency.exponentialRampToValueAtTime(f0, t + 0.045);
    var pg = ctx.createGain(); env(pg, t, 0.004, 0.2 * (0.45 + gain), 0.45);
    o.connect(pg); pg.connect(master); pg.connect(verb);
    o.start(t); o.stop(t + 0.55);
    gulp(t + 0.55, 0.22);
    swell(t + 0.6, gain, tol);
  };

  A.swallow = function () {
    if (!A.ready) return;
    var t = ctx.currentTime + 0.05;
    gulp(t + 0.4, 0.5);
    var s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    var f = ctx.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(180, t); f.frequency.exponentialRampToValueAtTime(5200, t + 2.6); f.frequency.exponentialRampToValueAtTime(260, t + 5.4);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11, t + 2.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 5.6);
    s.connect(f); f.connect(g); g.connect(master); g.connect(verb);
    s.start(t); s.stop(t + 6);
    swell(t + 0.9, 1.25, 0);
  };

  A.chime = function () {
    if (!A.ready) return;
    var t = ctx.currentTime + 0.02;
    var a = BELL_DAWN[(Math.random() * BELL_DAWN.length) | 0];
    bell(t, a, 0.07, 0, true);
    bell(t + 0.28, a * 1.5, 0.045, 0, true);
  };

  A.ping = function () {
    if (!A.ready || ctx.state !== 'running') return;
    var now = ctx.currentTime;
    if (now - lastPing < 1.2) return;
    lastPing = now;
    [1318.5, 987.77].forEach(function (f, i) {
      var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      var g = ctx.createGain(); env(g, now + i * 0.09, 0.003, 0.035, 0.25);
      o.connect(g); g.connect(master);
      o.start(now + i * 0.09); o.stop(now + i * 0.09 + 0.35);
    });
  };

  A.breath = function (ph) {
    if (!A.ready) return;
    var t = ctx.currentTime;
    brG.gain.cancelScheduledValues(t); brF.frequency.cancelScheduledValues(t);
    brG.gain.setValueAtTime(brG.gain.value, t); brF.frequency.setValueAtTime(brF.frequency.value, t);
    if (ph === 0) { brG.gain.linearRampToValueAtTime(0.085, t + 3.8); brF.frequency.linearRampToValueAtTime(1100, t + 4); }
    else if (ph === 1) { brG.gain.linearRampToValueAtTime(0.012, t + 1.2); }
    else if (ph === 2) { brG.gain.linearRampToValueAtTime(0.065, t + 0.8); brG.gain.linearRampToValueAtTime(0.0, t + 6); brF.frequency.linearRampToValueAtTime(360, t + 6); }
    else { brG.gain.linearRampToValueAtTime(0, t + 0.8); }
  };

  A.cut = function () {
    if (!A.ready) return;
    var t = ctx.currentTime;
    [padG.gain, airG.gain, tinG.gain].forEach(function (p) { p.cancelScheduledValues(t); p.setValueAtTime(0, t); });
    holdUntil = t + 1.6;
    var o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(72, t); o.frequency.exponentialRampToValueAtTime(28, t + 1.5);
    var g = ctx.createGain(); env(g, t, 0.005, 0.6, 1.7);
    o.connect(g); g.connect(master); g.connect(verb);
    o.start(t); o.stop(t + 1.9);
  };

  A.empty = function () {
    if (!A.ready) return;
    var t = ctx.currentTime + 1.0;
    [116.54, 138.59, 174.61].forEach(function (f, i) { piano(t + i * 0.35, f, 0.09); });
  };
})();
