/* xan — la lumière (WebGL, shaders écrits à la main)
   passe 1 : la scène (bokeh de fête, brouillard, pluie, eau, matin) + rémanence
   passe 2 : l’œil (aberration, double vue, migraine, grain, noir, blanc) */
(function () {
  'use strict';

  var canvas = document.getElementById('gl');
  var noop = function () {};
  var api = { ok: false, canvas: canvas, render: noop, capture: function (cb) { cb(null); }, resize: noop };
  window.XGL = api;

  var keep = /[?&](snap|og)=1/.test(location.search);
  var gl = null;
  try {
    var opts = { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: keep, powerPreference: 'high-performance' };
    gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
  } catch (e) { gl = null; }
  if (!gl) { document.documentElement.classList.add('no-webgl'); return; }

  var VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

  var COMMON = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }',
    'vec2 h22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }',
    'float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(h12(i), h12(i + vec2(1.0, 0.0)), u.x), mix(h12(i + vec2(0.0, 1.0)), h12(i + vec2(1.0, 1.0)), u.x), u.y); }',
    'float fbm(vec2 p){ float v = 0.0, a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);',
    '  for (int i = 0; i < 4; i++){ v += a * noise(p); p = m * p; a *= 0.5; } return v; }'
  ].join('\n');

  var SCENE = COMMON + '\n' + [
    'uniform sampler2D uPrev;',
    'uniform vec2 uRes;',
    'uniform float uTime;',
    'uniform vec2 uMouse;',
    'uniform vec3 uBg, uFog, uC1, uC2, uC3;',
    'uniform float uWarm, uWave, uAnx, uBokeh, uFocus, uTrail, uSmear, uDrift, uBeat;',
    'uniform float uFlash; uniform vec2 uFlashPos;',
    'uniform float uWater, uMorning, uCold, uDawn, uSun, uTol, uLight, uRain, uSplit;',

    /* palette froide : l’angoisse, néons de bureau */
    'const vec3 kBg = vec3(0.028, 0.036, 0.050);',
    'const vec3 kFog = vec3(0.055, 0.070, 0.092);',
    'const vec3 kC1 = vec3(0.58, 0.66, 0.78);',
    'const vec3 kC2 = vec3(0.36, 0.44, 0.58);',
    'const vec3 kC3 = vec3(0.82, 0.86, 0.92);',

    /* une couche de bokeh : un disque flou par cellule, voisins 3×3 */
    'vec3 bokeh(vec2 p, float sc, float seed, float t, float sz, float soft, vec3 c1, vec3 c2, vec3 c3, float flick){',
    '  vec2 q = p * sc + vec2(t * 0.011 * (1.0 + seed), -t * 0.006 * (2.0 - seed));',
    '  vec2 ip = floor(q), fp = fract(q);',
    '  vec3 acc = vec3(0.0);',
    '  for (int j = -1; j <= 1; j++){',
    '    for (int i = -1; i <= 1; i++){',
    '      vec2 g = vec2(float(i), float(j));',
    '      vec2 id = ip + g;',
    '      vec2 h = h22(id + seed * 31.7);',
    '      if (h.x < 0.42) continue;',
    '      vec2 o = 0.5 + 0.3 * sin(t * (0.12 + 0.22 * h.y) + 6.2831 * h.yx);',
    '      float r = sz * (0.55 + 0.45 * fract(h.x * 13.7));',
    '      float d = length(g + o - fp);',
    '      float disc = 1.0 - smoothstep(r * (1.0 - soft), r, d);',
    '      float rim = smoothstep(r * 0.45, r * 0.97, d) * disc;',
    '      float tw = 0.7 + 0.3 * sin(t * (0.5 + h.y * 1.3) + h.x * 50.0);',
    '      tw *= 1.0 - flick * 0.85 * step(0.86, h12(id + floor(t * 11.0)));',
    '      vec3 c = mix(c1, c2, step(0.36, h.y));',
    '      c = mix(c, c3, step(0.7, h.y));',
    '      acc += c * (disc * 0.5 + rim * 0.5) * tw;',
    '    }',
    '  }',
    '  return acc;',
    '}',

    'vec3 room(vec2 p, float asp, float t){',
    '  vec3 r = mix(vec3(0.925, 0.91, 0.895), vec3(0.985, 0.975, 0.96), smoothstep(-0.5, 0.5, p.y));',
    '  vec2 wp = p - vec2(0.62 * asp, 0.58);',
    '  r += vec3(1.0, 0.96, 0.88) * exp(-length(wp) * 1.7) * 0.2;',
    '  r -= vec3(0.028, 0.032, 0.03) * fbm(p * 1.8 + vec2(t * 0.015, 0.0));',
    '  vec3 cold = mix(vec3(0.66, 0.71, 0.77), vec3(0.82, 0.85, 0.89), smoothstep(-0.5, 0.5, p.y));',
    '  cold -= vec3(0.07) * fbm(p * 2.6 + vec2(t * 0.04, -t * 0.03));',
    '  r = mix(r, cold, uCold);',
    '  vec3 calm = mix(vec3(1.0, 0.80, 0.68), vec3(0.84, 0.84, 0.97), smoothstep(-0.6, 0.65, p.y));',
    '  vec2 sp = vec2(0.0, -0.8 + 0.34 * uSun);',
    '  float sd = length((p - sp) * vec2(1.0, 1.25));',
    '  calm += vec3(1.0, 0.72, 0.46) * exp(-sd * 2.4) * 0.42;',
    '  calm += vec3(1.0, 0.93, 0.8) * (1.0 - smoothstep(0.0, 0.12, sd)) * 0.35;',
    '  calm -= vec3(0.02, 0.03, 0.0) * fbm(vec2(p.x * 1.2 + t * 0.01, p.y * 4.0));',
    '  return mix(r, calm, uDawn);',
    '}',

    'void main(){',
    '  vec2 uv = gl_FragCoord.xy / uRes;',
    '  float asp = uRes.x / uRes.y;',
    '  vec2 p = (uv - 0.5) * vec2(asp, 1.0);',
    '  vec2 mp = (uMouse - 0.5) * vec2(asp, 1.0);',
    '  float t = uTime;',
    '  if (uWater > 0.01) p += uWater * 0.016 * vec2(sin(p.y * 9.0 + t * 1.1), cos(p.x * 8.0 - t * 0.9));',

    /* la vague du premier comprimé : le chaud gagne depuis le centre */
    '  float rr = length(p) + (fbm(p * 3.0 + t * 0.15) - 0.5) * 0.3;',
    '  float w = uWarm * (1.0 - smoothstep(uWave - 0.3, uWave, rr));',
    '  vec3 bg = mix(kBg, uBg, w), fog = mix(kFog, uFog, w);',
    '  vec3 c1 = mix(kC1, uC1, w), c2 = mix(kC2, uC2, w), c3 = mix(kC3, uC3, w);',
    '  float soft = mix(0.16, mix(0.62, 0.1, uFocus), w);',
    '  float szk = mix(0.5, 1.0, w);',

    '  float f = fbm(p * 1.4 + vec2(t * 0.018, -t * 0.012));',
    '  float f2 = fbm(p * 2.8 - vec2(t * 0.01, t * 0.02) + f);',
    '  vec3 col = bg + fog * (0.55 * f + 0.45 * f2) * 1.35;',
    '  float md = dot(p - mp, p - mp);',
    '  col += fog * 0.9 * exp(-md * 3.0) * uLight;',
    '  col *= 1.0 + uBeat * 0.3 * w;',

    '  vec3 bk = bokeh(p + mp * 0.06, 2.1, 0.0, t, 0.44 * szk, soft, c1, c2, c3, uAnx) * 0.55;',
    '  bk += bokeh(p + mp * 0.03, 3.9, 1.0, t, 0.38 * szk, soft * 0.8, c1, c2, c3, uAnx) * 0.42;',
    '  bk += bokeh(p + mp * 0.012, 7.2, 2.0, t, 0.3 * szk, soft * 0.6, c1, c2, c3, uAnx) * 0.3;',
    '  bk *= uBokeh * (1.0 + 1.5 * exp(-md * 4.0) * uLight) * (1.0 + uBeat * 0.6 * w);',
    '  col += bk;',
    '  col += c3 * exp(-md * 70.0) * 0.55 * uLight;',

    '  float edge = abs(rr - uWave);',
    '  col += c3 * 0.5 * exp(-edge * 16.0) * uWarm * (1.0 - smoothstep(1.6, 2.2, uWave));',

    '  if (uRain > 0.01){',
    '    float cx = floor(p.x * 130.0);',
    '    float hh = h12(vec2(cx, 7.0));',
    '    float y = fract(p.y * 0.7 + t * (0.8 + hh) + hh * 10.0);',
    '    float streak = smoothstep(0.0, 0.015, y) * (1.0 - smoothstep(0.015, 0.16, y)) * step(0.78, hh);',
    '    col += mix(c1, c3, hh) * streak * uRain * 0.32;',
    '  }',

    '  if (uWater > 0.01){',
    '    vec2 cp = p * 3.4 + vec2(t * 0.04, t * 0.025);',
    '    vec2 i2 = cp; float c = 1.0;',
    '    for (int n = 0; n < 4; n++){',
    '      float tt = t * 0.32 * (1.0 - 3.5 / float(n + 1));',
    '      i2 = cp + vec2(cos(tt - i2.x) + sin(tt + i2.y), sin(tt - i2.y) + cos(tt + i2.x));',
    '      c += 1.0 / length(vec2(1.24 / sin(i2.x + tt), 1.24 / cos(i2.y + tt)));',
    '    }',
    '    c /= 4.0; c = 1.17 - pow(c, 1.4);',
    '    float caus = clamp(pow(abs(c), 6.0), 0.0, 1.6);',
    '    float shaft = 0.45 + 0.55 * smoothstep(-0.6, 0.6, p.y + (f - 0.5) * 0.6);',
    '    col = mix(col, col * vec3(0.3, 0.62, 0.8) + vec3(0.0, 0.02, 0.04), uWater * 0.82);',
    '    col += vec3(0.42, 0.9, 1.0) * caus * shaft * 0.3 * uWater;',
    '  }',

    '  vec2 fp2 = (uFlashPos - 0.5) * vec2(asp, 1.0);',
    '  col += vec3(1.0, 0.96, 0.9) * uFlash * (0.18 + 0.82 * exp(-dot(p - fp2, p - fp2) * 4.5));',

    '  float l = dot(col, vec3(0.299, 0.587, 0.114));',
    '  col = mix(col, vec3(l) * 0.82, uTol * 0.82);',

    /* rémanence : la nuit laisse des traînées */
    '  vec2 pu = (uv - 0.5) * (1.0 - 0.003 * uDrift) + 0.5;',
    '  pu += uDrift * 0.0012 * vec2(sin(t * 0.7 + uv.y * 6.0), cos(t * 0.6 + uv.x * 6.0));',
    '  vec3 prev = texture2D(uPrev, pu).rgb;',
    '  col = max(col, prev * uTrail - 0.004);',
    '  col = mix(col, prev, uSmear);',

    '  float mo = uMorning;',
    '  if (uSplit > 0.0) mo = smoothstep(0.47, 0.53, uv.x);',
    '  if (mo > 0.001) col = mix(col, room(p, asp, t), mo);',
    '  col += (h12(gl_FragCoord.xy + fract(t) * 91.0) - 0.5) / 255.0;',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  var POST = COMMON + '\n' + [
    'uniform sampler2D uScene;',
    'uniform vec2 uRes, uSceneRes;',
    'uniform float uTime, uCA, uDbl, uShake, uVig, uThrob, uGrain, uBlack, uWhite, uBloom, uDay;',
    'void main(){',
    '  vec2 uv = gl_FragCoord.xy / uRes;',
    '  float t = uTime;',
    '  if (uShake > 0.0) uv += uShake * vec2(sin(t * 47.0) * 0.6 + sin(t * 91.0) * 0.4, cos(t * 53.0) * 0.6 + sin(t * 77.0) * 0.4) / uRes;',
    '  vec2 c = uv - 0.5;',
    '  uv = 0.5 + c * (1.0 - 0.007 * uThrob);',
    '  c = uv - 0.5;',
    '  float r2 = dot(c, c);',
    '  vec2 off = c * uCA * (0.5 + 3.0 * r2);',
    '  vec3 col;',
    '  col.r = texture2D(uScene, uv + off).r;',
    '  col.g = texture2D(uScene, uv).g;',
    '  col.b = texture2D(uScene, uv - off).b;',
    '  if (uDbl > 0.001){',
    '    vec2 d = vec2(0.02, 0.007) * uDbl * (0.7 + 0.3 * sin(t * 0.9));',
    '    vec3 g2 = texture2D(uScene, uv + d).rgb;',
    '    col = mix(col, max(col, g2), 0.55 * uDbl);',
    '  }',
    '  if (uBloom > 0.001){',
    '    vec3 b = vec3(0.0);',
    '    vec2 px = 1.0 / uSceneRes;',
    '    for (int i = 0; i < 8; i++){',
    '      float a = float(i) * 0.7854 + 0.39;',
    '      vec2 dir = vec2(cos(a), sin(a));',
    '      b += texture2D(uScene, uv + dir * px * 5.0).rgb;',
    '      b += texture2D(uScene, uv + dir * px * 13.0).rgb * 0.6;',
    '    }',
    '    b /= 12.8;',
    '    col += max(b - 0.22, 0.0) * uBloom;',
    '  }',
    '  float v = 1.0 - smoothstep(0.22, 0.95, length(c * vec2(1.0, 1.15)) * (1.0 + 0.4 * uThrob));',
    '  vec3 vc = mix(vec3(0.0), vec3(0.78, 0.68, 0.71), uDay);',
    '  col = mix(col, col * vc, (1.0 - v) * uVig);',
    '  col += (h12(gl_FragCoord.xy + fract(t * 7.3) * 113.0) - 0.5) * uGrain;',
    '  col = mix(col, vec3(0.0), uBlack);',
    '  col = mix(col, vec3(1.0), uWhite);',
    '  gl_FragColor = vec4(col, 1.0);',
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
  function program(fsrc, names) {
    var vs = compile(gl.VERTEX_SHADER, VS), fs = compile(gl.FRAGMENT_SHADER, fsrc);
    if (!vs || !fs) return null;
    var p = gl.createProgram();
    gl.attachShader(p, vs); gl.attachShader(p, fs);
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('[xan] link :', gl.getProgramInfoLog(p)); return null; }
    var u = {};
    names.forEach(function (n) { u[n] = gl.getUniformLocation(p, n); });
    return { p: p, u: u };
  }

  var SP = program(SCENE, ['uPrev', 'uRes', 'uTime', 'uMouse', 'uBg', 'uFog', 'uC1', 'uC2', 'uC3', 'uWarm', 'uWave', 'uAnx',
    'uBokeh', 'uFocus', 'uTrail', 'uSmear', 'uDrift', 'uBeat', 'uFlash', 'uFlashPos', 'uWater', 'uMorning', 'uCold', 'uDawn',
    'uSun', 'uTol', 'uLight', 'uRain', 'uSplit']);
  var PP = program(POST, ['uScene', 'uRes', 'uSceneRes', 'uTime', 'uCA', 'uDbl', 'uShake', 'uVig', 'uThrob', 'uGrain', 'uBlack',
    'uWhite', 'uBloom', 'uDay']);
  if (!SP || !PP) { document.documentElement.classList.add('no-webgl'); return; }

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);

  function target(w, h) {
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex: tex, fb: fb };
  }
  function drop(t) { if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } }

  /* l’écran à pleine résolution (grain net), la scène plus bas (le flou est l’œuvre) */
  var small = window.innerWidth < 760;
  var sScale = small ? 0.42 : 0.5, S_MIN = 0.26, S_MAX = 0.62;
  var cw = 0, ch = 0, sw = 0, sh = 0, A = null, B = null;
  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var W = window.innerWidth, H = window.innerHeight;
    var k = Math.min(dpr, Math.sqrt(2.6e6 / Math.max(1, W * H)));
    var nw = Math.max(2, Math.round(W * k)), nh = Math.max(2, Math.round(H * k));
    if (nw !== cw || nh !== ch) { cw = nw; ch = nh; canvas.width = cw; canvas.height = ch; }
    var tw = Math.max(2, Math.round(W * sScale)), th = Math.max(2, Math.round(H * sScale));
    if (tw !== sw || th !== sh) {
      sw = tw; sh = th;
      drop(A); drop(B);
      A = target(sw, sh); B = target(sw, sh);
    }
  }

  var acc = 0, frames = 0, lastAdj = 0, capCb = null;
  function render(t, dt, V, P, mouse) {
    if (!api.ok) return;
    frames++; acc += dt;
    if (t - lastAdj > 2.5 && frames > 40) {
      var avg = acc / frames;
      if (avg > 1 / 40 && sScale > S_MIN) { sScale = Math.max(S_MIN, sScale - 0.06); resize(); }
      else if (avg < 1 / 58 && sScale < S_MAX) { sScale = Math.min(S_MAX, sScale + 0.03); resize(); }
      acc = 0; frames = 0; lastAdj = t;
    }
    var tt = t % 1800;

    var u = SP.u;
    gl.useProgram(SP.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, B.fb);
    gl.viewport(0, 0, sw, sh);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, A.tex);
    gl.uniform1i(u.uPrev, 0);
    gl.uniform2f(u.uRes, sw, sh);
    gl.uniform1f(u.uTime, tt);
    gl.uniform2f(u.uMouse, mouse.x, 1 - mouse.y);
    gl.uniform3fv(u.uBg, P.bg); gl.uniform3fv(u.uFog, P.fog);
    gl.uniform3fv(u.uC1, P.c1); gl.uniform3fv(u.uC2, P.c2); gl.uniform3fv(u.uC3, P.c3);
    gl.uniform1f(u.uWarm, V.warm); gl.uniform1f(u.uWave, V.wave); gl.uniform1f(u.uAnx, V.anx);
    gl.uniform1f(u.uBokeh, V.bokeh); gl.uniform1f(u.uFocus, V.focus);
    gl.uniform1f(u.uTrail, V.trail); gl.uniform1f(u.uSmear, V.smear); gl.uniform1f(u.uDrift, V.drift);
    gl.uniform1f(u.uBeat, V.beat); gl.uniform1f(u.uFlash, V.flash);
    gl.uniform2f(u.uFlashPos, V.fx, 1 - V.fy);
    gl.uniform1f(u.uWater, V.water); gl.uniform1f(u.uMorning, V.morning); gl.uniform1f(u.uCold, V.cold);
    gl.uniform1f(u.uDawn, V.dawn); gl.uniform1f(u.uSun, V.sun); gl.uniform1f(u.uTol, V.tol);
    gl.uniform1f(u.uLight, V.light); gl.uniform1f(u.uRain, V.rain); gl.uniform1f(u.uSplit, V.split || 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    u = PP.u;
    gl.useProgram(PP.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cw, ch);
    gl.bindTexture(gl.TEXTURE_2D, B.tex);
    gl.uniform1i(u.uScene, 0);
    gl.uniform2f(u.uRes, cw, ch);
    gl.uniform2f(u.uSceneRes, sw, sh);
    gl.uniform1f(u.uTime, tt);
    gl.uniform1f(u.uCA, V.ca); gl.uniform1f(u.uDbl, V.dbl);
    gl.uniform1f(u.uShake, V.shake * (cw / Math.max(1, window.innerWidth)));
    gl.uniform1f(u.uVig, V.vig); gl.uniform1f(u.uThrob, V.throbOut);
    gl.uniform1f(u.uGrain, V.grain); gl.uniform1f(u.uBlack, V.black); gl.uniform1f(u.uWhite, V.white);
    gl.uniform1f(u.uBloom, V.bloom); gl.uniform1f(u.uDay, V.day);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    var tmp = A; A = B; B = tmp;
    if (capCb) { var cb = capCb; capCb = null; cb(canvas); }
  }

  api.ok = true;
  api.render = render;
  api.resize = resize;
  /* la photo : lue juste après le dessin, dans la même image */
  api.capture = function (cb) { capCb = cb; };
  window.addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
    api.ok = false;
    document.documentElement.classList.add('no-webgl');
  });
  resize();
})();
