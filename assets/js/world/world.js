/*
 * The model, drawn live: builds the land and everything on it, then draws one frame for a given moment.
 * It owns its canvas and nothing else; scrolling, pointers and text belong to the page.
 */
import { TAU, add, clamp, lerp, lookAt, matInv, matMul, mul, noise, norm, ortho, perspective, rng, smooth, sub, xform } from './math.js';
import { buffer, program, sceneTarget, shadowTarget, target, texture, vao } from './gl.js';
import { DH, S0, STEP, buildLand, makePath, road } from './land.js';
import { buildWorks } from './build.js';
import { S } from './shaders.js';
import { light, moment } from './tour.js';

const NEAR = 3, FAR = 9000;

export class World {
  constructor(canvas, { dpr = 1, samples = 4, shadow = 2048, taps = 12, soft = 2.2, any = false } = {}) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !any });
    if (!gl) throw new Error('WebGL2 is not available');
    Object.assign(this, { gl, canvas, q: { dpr, samples, shadow, soft } });
    const fix = (src) => src.replace(/\bTAPS\b/g, String(taps));
    this.prog = {};
    for (const k in S) this.prog[k] = program(gl, fix(S[k][0]), fix(S[k][1]), k);
    this.empty = gl.createVertexArray();
    this.noise = this.makeNoise();
    this.build();
    this.shadow = shadowTarget(gl, shadow);
    this.resize();
  }

  /** A tiling texture: r a soft height, g and b its slope, a a finer grain. */
  makeNoise() {
    const n = 256, d = new Uint8Array(n * n * 4), h = new Float32Array(n * n);
    const tile = (x, y, f, seed) => {                     // value noise that repeats every f cells
      const u = x / n * f, v = y / n * f, xi = Math.floor(u), yi = Math.floor(v), a = u - xi, b = v - yi, s = (t) => t * t * t * (t * (t * 6 - 15) + 10);
      const g = (i, j) => noise(((xi + i) % f) + seed, ((yi + j) % f) + seed * 1.7), p = s(a), q = s(b);
      return (g(0, 0) * (1 - p) + g(1, 0) * p) * (1 - q) + (g(0, 1) * (1 - p) + g(1, 1) * p) * q;
    };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = tile(x, y, 5, 3) * 0.5 + tile(x, y, 11, 17) * 0.27 + tile(x, y, 23, 41) * 0.14 + tile(x, y, 47, 7) * 0.09;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const at = (i, j) => h[((y + j + n) % n) * n + ((x + i + n) % n)], o = (y * n + x) * 4;
      d[o] = clamp((h[y * n + x] - 0.2) / 0.6) * 255;
      d[o + 1] = clamp(0.5 - (at(1, 0) - at(-1, 0)) * 9) * 255; d[o + 2] = clamp(0.5 - (at(0, 1) - at(0, -1)) * 9) * 255;
      d[o + 3] = (tile(x, y, 64, 5) * 0.6 + tile(x, y, 128, 29) * 0.4) * 255;
    }
    const gl = this.gl;
    return texture(gl, n, n, { data: d, wrap: gl.REPEAT, mips: true });
  }

  build() {
    const gl = this.gl, path = (this.path = makePath()), land = buildLand(path), works = buildWorks(path, land);
    this.level = land.level;
    this.land = land.chunks.map((c) => ({ s0: c.s0, s1: c.s1, count: c.count, vao: vao(gl, [{ buf: buffer(gl, c.vertices), stride: 24, attrs: [[0, 3, gl.FLOAT, false, 0], [1, 4, gl.BYTE, true, 12], [2, 2, gl.FLOAT, false, 16]] }], c.indices) }));
    this.parts = [];
    for (const { shape, vertices, indices, groups } of works.parts) {
      const mesh = buffer(gl, vertices);
      for (const g of groups) this.parts.push({
        boxy: shape === 'box' ? 1 : 0, s0: g.s0, s1: g.s1, n: indices.length, count: g.count,
        vao: vao(gl, [
          { buf: mesh, stride: 24, attrs: [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.FLOAT, false, 12]] },
          { buf: buffer(gl, new Uint8Array(g.data)), stride: 60, divisor: 1, attrs: [[2, 3, gl.FLOAT, false, 0], [3, 3, gl.FLOAT, false, 12], [4, 4, gl.FLOAT, false, 24], [5, 4, gl.UNSIGNED_BYTE, true, 40], [6, 4, gl.FLOAT, false, 44]] },
        ], indices),
      });
    }
    const r = works.ribbons;
    this.ribbons = { count: r.count, vao: vao(gl, [{ buf: buffer(gl, r.vertices), stride: 40, attrs: [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.FLOAT, false, 12], [2, 4, gl.FLOAT, false, 24]] }], r.indices) };
    this.pathTex = texture(gl, path.n, 1, { internal: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT, data: path.data, filter: gl.NEAREST });
    this.makeTraffic();
  }

  /* cars and lorries, the train, and the machines that lay the road */
  makeTraffic() {
    const gl = this.gl, R = rng(7);
    const solid = (boxes) => {
      const v = [], ix = [];
      for (const [x, y, z, w, h, d, m, top = 1, front = m, back = m] of boxes) {
        const a = w / 2, b = d / 2, t = top, p = [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], [-a * t, h, -b * t], [a * t, h, -b * t], [a * t, h, b * t], [-a * t, h, b * t]].map((q) => [q[0] + x, q[1] + y, q[2] + z]);
        const face = (i, j, k, l, mm) => {
          const A = p[i], B = p[j], D = p[l], n = norm([(B[1] - A[1]) * (D[2] - A[2]) - (B[2] - A[2]) * (D[1] - A[1]), (B[2] - A[2]) * (D[0] - A[0]) - (B[0] - A[0]) * (D[2] - A[2]), (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0])]), o = v.length / 7;
          for (const q of [i, j, k, l]) v.push(...p[q], ...n, mm);
          ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
        };
        face(7, 6, 5, 4, m); face(1, 0, 4, 5, back); face(3, 2, 6, 7, front); face(0, 3, 7, 4, m); face(2, 1, 5, 6, m);
      }
      return { v: new Float32Array(v), ix: new Uint16Array(ix) };
    };
    const make = (mesh, list) => {
      const d = new Float32Array(list.flat());
      return { n: mesh.ix.length, count: list.length, vao: vao(gl, [
        { buf: buffer(gl, mesh.v), stride: 28, attrs: [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.FLOAT, false, 12], [2, 1, gl.FLOAT, false, 24]] },
        { buf: buffer(gl, d), stride: 28, divisor: 1, attrs: [[3, 4, gl.FLOAT, false, 0], [4, 3, gl.FLOAT, false, 16]] }], mesh.ix) };
    };
    // z runs forward; material: 0 body, 1 glass, 2 head lamps, 3 tail lamps, 4 board, 5 lit window
    const car = solid([[0, 0.35, 0, 1.9, 0.75, 4.5, 0], [0, 1.1, -0.25, 1.72, 0.66, 2.5, 1, 0.8], [0, 0.72, 2.25, 1.75, 0.2, 0.06, 2], [0, 0.78, -2.25, 1.75, 0.2, 0.06, 3]]);
    const lorry = solid([[0, 0.6, 3.7, 2.4, 2.3, 2.1, 0, 0.96], [0, 0.7, -1.1, 2.5, 3.1, 7.2, 4], [0, 1.7, 4.4, 2.1, 0.8, 0.6, 1], [0, 0.8, 4.76, 2.2, 0.26, 0.06, 2], [0, 0.8, -4.72, 2.3, 0.26, 0.06, 3]]);
    const paint = [[0.80, 0.82, 0.84], [0.72, 0.75, 0.78], [0.10, 0.13, 0.17], [0.03, 0.10, 0.24], [0.42, 0.45, 0.48], [0.80, 0.80, 0.78], [0.05, 0.13, 0.30], [0.02, 0.24, 0.10]];
    const lanes = [5.2, 9.35, 13.4], span = STEP * (this.path.n - 1), cars = [], lorries = [];
    for (let i = 0; i < 430; i++) {
      const heavy = R() < 0.24, side = R() < 0.5 ? -1 : 1, lane = heavy ? 2 : Math.floor(R() * 2.4), v = (heavy ? 17 : [31, 26, 22][lane]) + R() * 1.2;
      // traffic keeps left
      (heavy ? lorries : cars).push([R() * span, -side * lanes[lane] , side * v, heavy ? 1.12 : 1.18, ...(heavy ? paint[[1, 3, 7][Math.floor(R() * 3)]] : paint[Math.floor(R() * paint.length)])]);
    }
    const coach = solid([[0, 0.7, 0, 3.1, 3.3, 22.4, 0, 0.97], [0, 2.3, 0, 3.16, 0.9, 20.6, 5, 1]]), engine = solid([[0, 0.7, 0, 3.1, 3.4, 18, 0, 0.94, 2, 0], [0, 2.6, 7.2, 3.14, 0.9, 3.2, 1, 0.97]]);
    this.train = { coaches: make(coach, Array.from({ length: 9 }, (_, i) => [-24 * (i + 1), 0, 1, 1, 0.78, 0.80, 0.82])), engine: make(engine, [[0, 0, 1, 1, 0.0, 0.10, 0.28]]) };
    const G = [0.0, 0.32, 0.09], B = [0.8, 0.82, 0.83];
    const paver = solid([[0, 0.4, 3.4, 5.4, 2.2, 3.4, 0, 1.12], [0, 0.5, -0.6, 3.4, 2.3, 4.8, 0], [0, 0.2, -3.5, 11.4, 0.8, 1.2, 1], [-1.3, 2.8, -0.6, 0.2, 2, 0.2, 4], [1.3, 2.8, -0.6, 0.2, 2, 0.2, 4], [0, 4.8, -0.6, 3.8, 0.24, 4.2, 4]]);
    const roller = solid([[0, 0.1, 2.5, 3.2, 1.9, 1.9, 1, 0.8], [0, 0.1, -2.3, 3.2, 1.9, 1.9, 1, 0.8], [0, 1.3, 0, 2.3, 1.4, 5.2, 0], [0, 2.7, -0.3, 1.9, 1.5, 2, 1], [0, 4.2, -0.3, 2.3, 0.2, 2.4, 4]]);
    const tipper = solid([[0, 0.6, 3.9, 2.6, 2.4, 2.1, 0, 0.95, 2, 0], [0, 1.0, -0.9, 2.8, 2.1, 6.4, 4, 1.1, 4, 3]]);
    const both = (list) => [-9.4, 9.4].flatMap((t) => list.map(([ds, dt, k]) => [ds, t + dt, 1, k, ...G]));
    this.crew = [make(paver, both([[3.4, 0, 1.12]])), make(roller, [...both([[-17, -3, 1.2], [-30, 3, 1.2]])]), make(tipper, both([[16, 0, 1.18], [44, 2, 1.18], [74, -2, 1.18]]))];
    this.cars = [make(car, cars), make(lorry, lorries)];
  }

  resize(w = this.canvas.clientWidth, h = this.canvas.clientHeight) {
    const gl = this.gl, W = Math.max(2, Math.round(w * this.q.dpr)), H = Math.max(2, Math.round(h * this.q.dpr));
    if (this.w === W && this.h === H) return;
    this.w = this.canvas.width = W; this.h = this.canvas.height = H;
    for (const t of [this.scene, this.half, this.half2, this.g1, this.g1b, this.g2, this.g2b]) t && t.free();
    this.scene = sceneTarget(gl, W, H, this.q.samples);
    const T = (k) => target(gl, Math.max(2, Math.ceil(W / k)), Math.max(2, Math.ceil(H / k)));
    this.half = T(2); this.half2 = T(2); this.g1 = T(4); this.g1b = T(4); this.g2 = T(12); this.g2b = T(12);
  }

  /** Where the camera, the sun and the air are at clock c, with the pointer (px, py in -1..1; held: how firmly it has the sun) and the frame's shape. */
  compose(c, px = 0, py = 0, tweak = {}, held = 0) {
    const m = { ...moment(c), ...tweak }, P = this.path, aspect = this.w / this.h;
    const world = (s, r, u) => { const f = P.at(s, r); return [f.x, road(s) + u, f.z]; };
    // a tall screen stands further back, so the subject still fits its width
    const tall = clamp((1.5 - aspect) / 1.05), fov = m.fov * (1 + tall * 0.52);
    let eye0 = world(m.s, m.r, m.u), at = world(m.ls, m.lr, m.lu);
    if (this.look && this.look.k > 0.001) {                 // a word was pointed at: go and look at what it means
      const { to, near, k } = this.look, p = world(...to);
      at = add(at, mul(sub(p, at), k)); eye0 = add(eye0, mul(sub(p, eye0), near * k));
    }
    const f = norm(sub(at, eye0)), r = norm([-f[2], 0, f[0]]);
    const eye = add(eye0, add(mul(r, px * (m.sway ?? 7)), [0, -py * (m.sway ?? 7) * 0.55, 0]));
    // the lens slides to leave room for words: beside them on a wide screen, above them on a tall one
    const wide = 1 - tall; m.sx = m.dx * wide; m.sy = (m.dy ?? 0) + (m.dx > 0 ? 0.26 : 0.10) * tall;
    const l = light(m.h), bearing = P.at(m.s).h + (m.az + px * (m.sunX ?? 16)) * TAU / 360, el = clamp(m.el - py * (m.sunY ?? 5), 1.2, 80) * TAU / 360;
    let sun = [Math.sin(bearing) * Math.cos(el), Math.sin(el), -Math.cos(bearing) * Math.cos(el)];
    if (held * m.hold > 0) {                                // the sun goes where the pointer is, as long as that is in the sky
      const up = norm([-f[0] * f[1], f[0] * f[0] + f[2] * f[2], -f[2] * f[1]]), v = Math.tan(fov * TAU / 720), h = v * aspect;
      const d = norm(add(f, add(mul(r, (px * 0.94 - m.sx) * h), mul(up, (-py - m.sy) * v)))), low = Math.sin(m.el * 0.38 * TAU / 360);
      const p = norm([d[0], clamp(d[1], low, 0.42), d[2]]), k = held * m.hold;
      sun = norm(add(mul(sun, 1 - k), mul(p, k)));
    }
    return { m, l, eye, at, sun, fov: fov * TAU / 360, aspect, tall };
  }

  frame({ clock = 0, front, time = 0, px = 0, py = 0, held = 0, veil = 0, veilColor = [1, 1, 1], tweak, dof = 1, mat = 1, words = 0, sink = 0 } = {}) {
    const gl = this.gl, { m, l, eye, at, sun, fov, aspect, tall } = this.compose(clock, px, py, tweak, held), pr = this.prog;
    this.now = { m, sun, eye, at, heading: Math.atan2(at[0] - eye[0], eye[2] - at[2]) };
    const f = front ?? m.f, view = lookAt(eye, at), proj = perspective(fov, aspect, NEAR, FAR);
    proj[8] = -m.sx; proj[9] = -m.sy;
    const vp = matMul(proj, view), inv = matInv(vp);
    this.vp = vp;

    // where the haze under the words sits: low on the right for the headline's page, along the left after it, along the foot of a tall screen
    const g = smooth(0.02, 0.24, clock), zone = [[0.86, 0.02, g], [0.16, 0.26, g], [0.40, 0.72, g], [0.52, 0.98, g]].map(([a, b, k], i) => lerp(lerp(a, b, k), [0.5, 0, 1.5, 0.74][i], tall > 0.5 ? 1 : 0));

    /* the sun's view of the part of the model in front of the camera */
    const dir = norm(sub(at, eye)), flat = norm([dir[0], 0, dir[2]]), R = m.sh, c0 = add(eye, mul(flat, R * 0.82)); c0[1] = road(m.s) - 14;
    const lv = lookAt(add(c0, mul(sun, 1600)), c0, Math.abs(sun[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]);
    const tx = (2 * R) / this.q.shadow, o = xform(lv, [0, 0, 0]);
    lv[12] -= o[0] - Math.round(o[0] / tx) * tx; lv[13] -= o[1] - Math.round(o[1] / tx) * tx;    // whole texels, so shadows do not crawl
    const svp = matMul(ortho(-R, R, -R, R, 200, 3000), lv);

    const back = m.s - 160, ahead = m.s + 1750, seen = (q) => q.s1 > back && q.s0 < ahead, inSun = (q) => q.s1 > m.s - 120 && q.s0 < m.s + R * 2.1;
    const roadU = [S0, STEP, this.path.n, time];
    const drawTraffic = (p, base, lit) => {
      const set = (rel, line, frontAt) => p.set({ uRel: rel, uLine: line, uFront: frontAt });
      p.use({ ...base, uPath: this.pathTex, uRoad: roadU });
      set(0, [0, 0], f); for (const q of this.cars) this.inst(q);
      if (f < 6400) { set(1, [0, 0], f); for (const q of this.crew) this.inst(q); }
      const run = this.trainAt(clock);
      if (run != null) { set(1, [-46, -2.46], run); this.inst(this.train.engine); this.inst(this.train.coaches); }
    };

    gl.bindVertexArray(null);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadow.fbo);
    gl.viewport(0, 0, this.q.shadow, this.q.shadow);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.2, 5);
    pr.landDepth.use({ uVP: svp });
    for (const q of this.land) if (inSun(q)) { gl.bindVertexArray(q.vao); gl.drawElements(gl.TRIANGLES, q.count, gl.UNSIGNED_INT, 0); }
    pr.partDepth.use({ uVP: svp, uClock: clock });
    for (const q of this.parts) if (inSun(q)) this.inst(q);
    gl.disable(gl.POLYGON_OFFSET_FILL);

    const env = {
      uCam: eye, uSun: sun, uSunCol: l.sun, uZen: l.zen, uMid: l.mid, uHor: l.hor, uGlow: l.glow, uAmbT: l.ambT, uAmbB: l.ambB, uMistCol: l.mist,
      uMist: [m.mt, m.md, 20, time], uFog: [m.haze, 1 / 420, road(m.s)], uNight: l.night, uExpo: l.expo, uNoise: this.noise,
      uShadowMap: this.shadow.tex, uShadow: svp, uShade: [1 / this.q.shadow, this.q.soft], uVP: vp, uClock: clock,
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene.fbo);
    gl.viewport(0, 0, this.w, this.h);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    pr.land.use({ ...env, uSheet: DH });
    for (const q of this.land) if (seen(q)) { gl.bindVertexArray(q.vao); gl.drawElements(gl.TRIANGLES, q.count, gl.UNSIGNED_INT, 0); }
    pr.ribbon.use({ ...env, uFront: f, uLampFrom: 4700 });
    gl.bindVertexArray(this.ribbons.vao); gl.drawElements(gl.TRIANGLES, this.ribbons.count, gl.UNSIGNED_INT, 0);
    pr.part.use(env);
    for (const q of this.parts) if (seen(q)) { pr.part.set({ uBoxy: q.boxy }); this.inst(q); }
    drawTraffic(pr.traffic, env);
    gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
    pr.sky.use({ ...env, uInv: inv, uRidge: m.ridge ?? 1 });
    gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (words > 0 && this.words) {
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      pr.title.use({ ...env, uWords: this.words.tex, uInk: this.words.ink, uShow: words, uSink: sink });
      gl.bindVertexArray(this.words.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.BLEND);
    }
    gl.depthMask(true); gl.depthFunc(gl.LESS);
    this.scene.resolve();

    /* softness out of focus, light that spills */
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.empty);
    const pass = (p, to, u) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fbo : null); gl.viewport(0, 0, to ? to.w : this.w, to ? to.h : this.h); p.use(u); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const twice = (src, a, b, k = 1) => { pass(pr.blur, b, { uTex: src, uStep: [k / a.w, 0] }); pass(pr.blur, a, { uTex: b.tex, uStep: [0, k / a.h] }); };
    twice(this.scene.color, this.half, this.half2, 1.15);
    pass(pr.glow, this.g1b, { uTex: this.scene.color, uStep: [1 / this.w, 1 / this.h] });
    twice(this.g1b.tex, this.g1, this.g2.w ? this.g1b2 ||= target(gl, this.g1.w, this.g1.h) : this.g1b, 1);
    twice(this.g1.tex, this.g2, this.g2b, 1); twice(this.g2.tex, this.g2, this.g2b, 1.6);
    pass(pr.finish, null, {
      uTex: this.scene.color, uSoftTex: this.half.tex, uGlowTex: this.g1.tex, uGlowTex2: this.g2.tex, uDepth: this.scene.depth, uClip: [NEAR, FAR],
      uLens: [m.fo, m.fo * 1.1, dof, (time * 24) % 97], uVeil: veilColor, uVeilK: veil, uGlowK: 0.9, uMat: [...l.mat, (tall > 0.5 ? Math.max(m.mat, 0.66) : m.mat) * mat], uMatAt: zone,
    });
  }

  /** A picture of some words, to stand in the landscape. */
  setWords(picture, ink = [0.0033, 0.0137, 0.0331]) {
    const gl = this.gl;
    if (this.words) gl.deleteTexture(this.words.tex);
    else { const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, 80, gl.DYNAMIC_DRAW); this.words = { buf, vao: vao(gl, [{ buf, stride: 20, attrs: [[0, 3, gl.FLOAT, false, 0], [1, 2, gl.FLOAT, false, 12]] }]) }; }
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
    Object.assign(this.words, { tex, ink });
  }

  /** Stands the words `far` metres away, so that from the camera's place at clock c they cover the given box of the canvas (fractions, from the top left). */
  placeWords(box, { far = 1000, clock = 0, tweak } = {}) {
    const gl = this.gl, { m, eye, at, fov, aspect } = this.compose(clock, 0, 0, tweak), proj = perspective(fov, aspect, NEAR, FAR);
    proj[8] = -m.sx; proj[9] = -m.sy;
    const inv = matInv(matMul(proj, lookAt(eye, at))), f = norm(sub(at, eye)), v = [];
    for (const [u, w] of [[0, 1], [1, 1], [0, 0], [1, 0]]) {
      const p = xform(inv, [(box.x + box.w * u) * 2 - 1, 1 - (box.y + box.h * w) * 2, 1]), d = norm(sub(p, eye)), k = far / (d[0] * f[0] + d[1] * f[1] + d[2] * f[2]);
      v.push(...add(eye, mul(d, k)), u, w);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.words.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(v));
  }

  /** The train runs once the wires are up: where its front is, relative to nothing but the alignment. */
  trainAt(clock) {
    if (clock < 3.62 || clock > 4.7) return null;
    return 3130 + (clock - 3.62) * 900;
  }

  inst(q) {
    const gl = this.gl;
    gl.bindVertexArray(q.vao);
    gl.drawElementsInstanced(gl.TRIANGLES, q.n, gl.UNSIGNED_SHORT, 0, q.count);
  }
}
