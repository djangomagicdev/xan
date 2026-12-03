/* xan — fond génératif (WebGL, shader écrit à la main)
   états : angoisse · calme chimique · tolérance · sevrage · dépression · aube */
(function () {
  'use strict';

  var canvas = document.getElementById('gl');
  var U = {
    anx: 1, calm: 0, glitch: 0, depr: 0, dawn: 0, pills: 0, tol: 0,
    flash: 0, swallow: 0, beat: 0, breath: 0, mx: 0.5, my: 0.5
  };
  var stub = { ok: false, U: U, render: function () {}, resize: function () {} };
  var keep = /[?&]at=/.test(location.search);

  var gl = null;
  try {
    var opts = { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: keep, powerPreference: 'high-performance' };
    gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
  } catch (e) { gl = null; }
  if (!gl) { window.XGL = stub; return; }

  var VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

  var FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'uniform vec2 uRes;',
    'uniform float uTime;',
    'uniform vec2 uMouse;',
    'uniform float uAnx, uCalm, uGlitch, uDepr, uDawn, uPills, uTol, uFlash, uSwallow, uBeat, uBreath;',

    'float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    'float noise(vec2 p){',
    '  vec2 i = floor(p), f = fract(p);',
    '  vec2 u = f * f * (3.0 - 2.0 * f);',
    '  float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));',
    '  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);',
    '}',
    'const mat2 M = mat2(1.6, 1.2, -1.2, 1.6);',
    'float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * noise(p); p = M * p; a *= 0.5; } return v; }',
    'float fbm3(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 3; i++){ v += a * noise(p); p = M * p; a *= 0.5; } return v; }',
    'float fill(float d, float w){ return 1.0 - smoothstep(-w, w, d); }',
    'float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }',

    /* --- angoisse : veines rouges qui battent avec le cœur --- */
    'vec3 anxLayer(vec2 p, float t){',
    '  vec2 q = p * 2.6;',
    '  float n = fbm3(q + vec2(t * 0.6, -t * 0.35));',
    '  float iso = fbm(q * 1.35 + n * 2.3 + vec2(0.0, t * 0.25));',
    '  float vein = 1.0 - smoothstep(0.0, 0.032, abs(iso - 0.5));',
    '  float vein2 = 1.0 - smoothstep(0.0, 0.018, abs(iso - 0.63));',
    '  vec3 col = vec3(0.026, 0.016, 0.022);',
    '  col += vec3(0.78, 0.05, 0.09) * vein * (0.22 + 0.95 * uBeat);',
    '  col += vec3(0.32, 0.02, 0.05) * vein2 * 0.55;',
    '  col += vec3(0.11, 0.0, 0.025) * n * (0.45 + uBeat);',
    '  float st = hash(floor(p * 150.0) + floor(t * 22.0));',
    '  col += vec3(0.07, 0.02, 0.03) * step(0.987, st);',
    '  col *= 0.86 + 0.28 * uBeat * exp(-dot(p, p) * 2.0);',
    '  return col;',
    '}',

    /* --- calme chimique : pastels liquides, iridescents --- */
    'vec3 calmLayer(vec2 p, float t){',
    '  float tc = t * 0.045;',
    '  vec2 m = (uMouse - 0.5) * vec2(uRes.x / uRes.y, 1.0);',
    '  vec2 pp = p * 1.15;',
    '  vec2 dm = p - m;',
    '  pp += dm * 0.22 * exp(-dot(dm, dm) * 6.0);',
    '  vec2 q = vec2(fbm(pp + vec2(0.0, tc)), fbm(pp + vec2(5.2, 1.3) - tc));',
    '  vec2 r = vec2(fbm(pp + 3.2 * q + vec2(1.7, 9.2) + tc * 1.3), fbm(pp + 3.2 * q + vec2(8.3, 2.8) - tc * 0.9));',
    '  float f = fbm(pp + 3.0 * r);',
    '  vec3 peach = vec3(1.00, 0.78, 0.68);',
    '  vec3 lav   = vec3(0.78, 0.73, 1.00);',
    '  vec3 sky   = vec3(0.66, 0.84, 1.00);',
    '  vec3 pink  = vec3(1.00, 0.72, 0.86);',
    '  vec3 cream = vec3(1.00, 0.95, 0.93);',
    '  vec3 col = mix(pink, lav, smoothstep(0.3, 0.68, f));',
    '  col = mix(col, peach, smoothstep(0.42, 0.85, r.x) * 0.75);',
    '  col = mix(col, sky, smoothstep(0.45, 1.05, length(q)) * 0.7);',
    '  col = mix(col, cream, smoothstep(0.66, 0.95, f) * 0.55);',
    '  col += 0.05 * cos(6.28318 * (f * 1.7 + vec3(0.0, 0.33, 0.67)) + t * 0.15) * vec3(1.0, 0.45, 1.0);',
    '  float lum = dot(col, vec3(0.299, 0.587, 0.114));',
    '  col = mix(vec3(lum), col, 1.18);',
    '  return col;',
    '}',

    /* --- comprimés qui flottent comme des bulles --- */
    'vec3 drawPills(vec3 col, vec2 p, float t, float amt){',
    '  float asp = uRes.x / uRes.y;',
    '  for (int i = 0; i < 9; i++){',
    '    float fi = float(i);',
    '    float h1 = fract(sin(fi * 12.9898) * 43758.5453);',
    '    float h2 = fract(sin(fi * 78.233) * 12543.123);',
    '    float h3 = fract(sin(fi * 39.425) * 24634.632);',
    '    float depth = 0.4 + 0.6 * h3;',
    '    vec2 c = vec2(sin(t * (0.03 + 0.03 * h1) + fi * 2.39) * asp * 0.56,',
    '                  mod(h2 * 2.4 + t * (0.012 + 0.022 * depth), 2.4) - 1.2);',
    '    float ang = t * (0.08 + 0.1 * h1) * (h2 > 0.5 ? 1.0 : -1.0) + fi * 1.7;',
    '    vec2 dir = vec2(cos(ang), sin(ang));',
    '    float len = (0.045 + 0.03 * h1) * depth;',
    '    float rad = (0.027 + 0.012 * h2) * depth;',
    '    vec2 a = c - dir * len, b = c + dir * len;',
    '    float blur = 0.0025 + (1.0 - depth) * 0.022;',
    '    float ds = sdSeg(p - vec2(0.012, -0.02) * depth, a, b) - rad;',
    '    col *= 1.0 - 0.13 * amt * depth * fill(ds, 0.03);',
    '    float d = sdSeg(p, a, b) - rad;',
    '    float mask = fill(d, blur) * amt;',
    '    if (mask > 0.001){',
    '      float side = step(0.0, dot(p - c, dir));',
    '      vec3 cA = (h3 > 0.5) ? vec3(1.0, 0.70, 0.56) : vec3(0.68, 0.72, 1.0);',
    '      vec3 cB = vec3(0.99, 0.97, 0.95);',
    '      vec3 pc = mix(cA, cB, side);',
    '      vec2 perp = vec2(-dir.y, dir.x);',
    '      float s = clamp(dot(p - c, perp) / rad, -1.0, 1.0);',
    '      float shade = sqrt(max(0.0, 1.0 - s * s));',
    '      vec3 lit = pc * (0.6 + 0.46 * shade);',
    '      lit += vec3(1.0) * pow(max(0.0, 1.0 - abs(s + 0.45) * 3.0), 3.0) * 0.55;',
    '      lit *= 1.0 - 0.22 * (1.0 - smoothstep(0.0, 0.004, abs(dot(p - c, dir))));',
    '      col = mix(col, lit, mask);',
    '    }',
    '  }',
    '  return col;',
    '}',

    /* --- dépression : brouillard gris, poussière qui tombe --- */
    'vec3 deprLayer(vec2 p, float t){',
    '  float fog = fbm(p * 0.9 + vec2(t * 0.012, t * 0.004));',
    '  float fog2 = fbm3(p * 2.2 - vec2(t * 0.008, 0.0));',
    '  vec3 col = vec3(0.040, 0.043, 0.050) + vec3(0.055, 0.058, 0.066) * fog + vec3(0.02) * fog2;',
    '  vec2 g = p * 22.0 + vec2(0.0, t * 0.32);',
    '  vec2 id = floor(g); vec2 fp = fract(g) - 0.5;',
    '  float hh = hash(id);',
    '  vec2 off = vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5;',
    '  float mote = step(0.965, hh) * (1.0 - smoothstep(0.0, 0.06, length(fp - off * 0.6)));',
    '  col += vec3(0.15, 0.15, 0.16) * mote * (0.5 + 0.5 * sin(t * 0.7 + hh * 40.0));',
    '  col *= 0.93 + 0.07 * uBeat;',
    '  return col;',
    '}',

    /* --- aube : horizon chaud, soleil, nuages --- */
    'vec3 dawnLayer(vec2 p, vec2 uv, float t, float late){',
    '  float y = uv.y;',
    '  vec3 lowE = vec3(0.98, 0.58, 0.42), midE = vec3(0.55, 0.36, 0.52), topE = vec3(0.13, 0.13, 0.27);',
    '  vec3 lowL = vec3(1.00, 0.88, 0.71), midL = vec3(0.99, 0.82, 0.76), topL = vec3(0.68, 0.80, 0.95);',
    '  vec3 lo = mix(lowE, lowL, late), mi = mix(midE, midL, late), to = mix(topE, topL, late);',
    '  vec3 col = mix(lo, mi, smoothstep(0.0, 0.45, y));',
    '  col = mix(col, to, smoothstep(0.35, 1.0, y));',
    '  vec2 sp = vec2(0.0, -0.62 + 0.42 * late);',
    '  float sd = length((p - sp) * vec2(1.0, 1.15));',
    '  col += vec3(1.0, 0.72, 0.42) * exp(-sd * 3.2) * (0.55 + 0.25 * late);',
    '  col += vec3(1.0, 0.92, 0.76) * (1.0 - smoothstep(0.0, 0.09, sd)) * 0.6;',
    '  float cl = fbm(vec2(p.x * 1.4 + t * 0.012, p.y * 4.5));',
    '  col = mix(col, col * 1.06 + vec3(0.05, 0.03, 0.04), smoothstep(0.55, 0.8, cl) * 0.6);',
    '  float an = atan(p.y - sp.y, p.x - sp.x);',
    '  float rays = 0.5 + 0.5 * sin(an * 18.0 + t * 0.05) * sin(an * 7.0 - t * 0.03);',
    '  col += vec3(1.0, 0.85, 0.6) * rays * exp(-sd * 1.6) * 0.06 * (1.0 + late);',
    '  return col;',
    '}',

    'vec3 scene(vec2 uv, float t){',
    '  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);',
    '  float edge = length(p) + (fbm3(p * 3.0 + t * 0.2) - 0.5) * 0.35;',
    '  float reveal = 1.0 - smoothstep(uSwallow * 1.5 - 0.25, uSwallow * 1.5 - 0.05, edge);',
    '  float cw = uCalm * reveal;',
    '  vec3 col;',
    '  if (cw > 0.001){',
    '    vec3 cc = calmLayer(p, t);',
    '    if (uPills > 0.001) cc = drawPills(cc, p, t, uPills);',
    '    col = (cw < 0.999) ? mix(anxLayer(p, t), cc, cw) : cc;',
    '  } else {',
    '    col = anxLayer(p, t);',
    '  }',
    '  if (uTol > 0.01){',
    '    float lv = mix(40.0, 4.0, uTol);',
    '    vec3 qc = floor(col * lv + 0.5) / lv;',
    '    col = mix(col, qc, smoothstep(0.0, 0.45, uTol));',
    '    float l = dot(col, vec3(0.299, 0.587, 0.114));',
    '    col = mix(vec3(l), col, 1.0 + uTol * 0.7);',
    '  }',
    '  if (uDepr > 0.001){',
    '    float l = dot(col, vec3(0.299, 0.587, 0.114));',
    '    col = mix(col, vec3(l) * 0.4, uDepr * 0.6);',
    '    col = mix(col, deprLayer(p, t), uDepr);',
    '  }',
    '  float dw = clamp(uDawn, 0.0, 1.0);',
    '  if (dw > 0.001){',
    '    col = mix(col, dawnLayer(p, uv, t, clamp(uDawn - 1.0, 0.0, 1.0)), dw);',
    '  }',
    '  return col;',
    '}',

    'void main(){',
    '  vec2 uv = gl_FragCoord.xy / uRes;',
    '  float t = uTime;',
    '  vec2 g = uv;',
    '  if (uGlitch > 0.001){',
    '    float tb = floor(t * 9.0);',
    '    vec2 blk = floor(uv * vec2(6.0, 22.0));',
    '    float on = step(1.0 - uGlitch * 0.18, hash(blk + tb * 1.37));',
    '    g.x += (hash(blk.yx + tb) - 0.5) * 0.18 * on;',
    '    g.y += (hash(blk + tb + 9.1) - 0.5) * 0.02 * on;',
    '    g.x += (hash(vec2(floor(uv.y * 160.0), tb)) - 0.5) * 0.008 * uGlitch;',
    '  }',
    '  vec3 col = scene(g, t);',
    '  if (uGlitch > 0.02){',
    '    float o = 0.004 + 0.018 * uGlitch;',
    '    col.r = scene(g + vec2(o, 0.0), t).r;',
    '  }',
    '  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);',
    '  col += vec3(1.0, 0.9, 0.95) * uFlash * 0.33 * exp(-dot(p, p) * 1.5);',
    '  col += vec3(1.0, 0.82, 0.62) * uBreath * 0.13 * exp(-dot(p, p) * 4.0);',
    '  vec2 vp = p * vec2(0.85, 1.1);',
    '  float vig = 1.0 - (0.1 * uCalm + (0.3 + 0.35 * uAnx) * (1.0 - uCalm) + 0.42 * uDepr) * dot(vp, vp);',
    '  col *= clamp(vig, 0.0, 1.0);',
    '  col += (hash(gl_FragCoord.xy + fract(t * 7.13) * 100.0) - 0.5) * (0.022 + 0.03 * uDepr);',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn('[xan] shader :', gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }
  var vs = compile(gl.VERTEX_SHADER, VS), fs = compile(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) { window.XGL = stub; return; }
  var prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn('[xan] link :', gl.getProgramInfoLog(prog));
    window.XGL = stub; return;
  }
  gl.useProgram(prog);

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  var names = ['uRes', 'uTime', 'uMouse', 'uAnx', 'uCalm', 'uGlitch', 'uDepr', 'uDawn', 'uPills', 'uTol', 'uFlash', 'uSwallow', 'uBeat', 'uBreath'];
  var u = {};
  names.forEach(function (n) { u[n] = gl.getUniformLocation(prog, n); });

  /* résolution adaptative : le flou fait partie de l’œuvre */
  var scale = window.innerWidth < 760 ? 0.5 : 0.6;
  var MIN = 0.32, MAX = 0.85, w = 0, h = 0;
  function resize() {
    var W = Math.max(2, Math.round(window.innerWidth * scale));
    var H = Math.max(2, Math.round(window.innerHeight * scale));
    if (W !== w || H !== h) {
      w = W; h = H;
      canvas.width = w; canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  }

  var acc = 0, frames = 0, lastAdj = 0;
  function render(t, dt) {
    if (!api.ok) return;
    frames++; acc += dt;
    if (t - lastAdj > 2.5 && frames > 40) {
      var avg = acc / frames;
      if (avg > 1 / 42 && scale > MIN) { scale = Math.max(MIN, scale - 0.08); resize(); }
      else if (avg < 1 / 57 && scale < MAX) { scale = Math.min(MAX, scale + 0.04); resize(); }
      acc = 0; frames = 0; lastAdj = t;
    }
    gl.uniform2f(u.uRes, w, h);
    gl.uniform1f(u.uTime, t % 3600);
    gl.uniform2f(u.uMouse, U.mx, U.my);
    gl.uniform1f(u.uAnx, U.anx);
    gl.uniform1f(u.uCalm, U.calm);
    gl.uniform1f(u.uGlitch, U.glitch);
    gl.uniform1f(u.uDepr, U.depr);
    gl.uniform1f(u.uDawn, U.dawn);
    gl.uniform1f(u.uPills, U.pills);
    gl.uniform1f(u.uTol, U.tol);
    gl.uniform1f(u.uFlash, U.flash);
    gl.uniform1f(u.uSwallow, U.swallow);
    gl.uniform1f(u.uBeat, U.beat);
    gl.uniform1f(u.uBreath, U.breath);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  var api = { ok: true, U: U, render: render, resize: resize };
  window.XGL = api;
  window.addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
    api.ok = false;
    document.documentElement.classList.add('no-webgl');
  });
  resize();
})();
