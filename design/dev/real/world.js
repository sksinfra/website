/*
 * The landscape, drawn live: loads its photographs, builds the land and everything on it, then draws one frame for a given
 * moment. It owns its canvas and nothing else; scrolling, pointers and text belong to the page.
 */
import { TAU, add, clamp, lerp, lookAt, matInv, matMul, mod, mul, noise, norm, ortho, perspective, rng, smooth, sub, xform } from './math.js';
import { buffer, layers, load, picture, program, sceneTarget, shadowTarget, target, texture, vao } from './gl.js';
import { AT, GORGE_Y, RIVER_Y, S0, STEP, buildLand, gorge, path, river, road, waterStrip } from './land.js';
import { FARM, TURN, makeFarm } from './farm.js';
import { plant } from './flora.js';
import { buildWorks, rigs, valleyRigs } from './build.js';
import * as V from './vehicles.js';
import * as Few from './far.js';
import { S } from './shaders.js';
import { DAY, light, moment, paint } from './tour.js';

const NEAR = 3, FAR = 15000;

export async function gather(base, day = DAY, more = [], half = false) {
  const json = (f) => fetch(base + f).then((r) => r.json()), names = [...new Set([...day.map((d) => d.sky), ...more])];
  const [trees, ground, sky] = await Promise.all(['trees', 'ground', 'sky'].map((n) => json(n + '.json'))), one = (n) => load(`${base}${n}.webp`, half), set = (n, j, k) => (j.split ? Promise.all(Array.from({ length: k }, (_, i) => one(`${n}_${i}`))) : one(n));
  const [tc, tn, gc, gn, ...skies] = await Promise.all([set('trees_col', trees, trees.layers), set('trees_nor', trees, trees.layers), set('ground_col', ground, ground.layers.length), set('ground_nor', ground, ground.layers.length), ...names.map((n) => one('sky_' + n))]);
  return { trees, ground, sky, tc, tn, gc, gn, skies: Object.fromEntries(names.map((n, i) => [n, skies[i]])) };
}

export class World {
  static async open(canvas, base, opts = {}) {
    const w = new World(canvas, opts), t0 = performance.now(), a = await gather(base, opts.day, opts.more, opts.half);
    w.times = { load: performance.now() - t0 };
    await w.furnish(a);
    return w;
  }

  constructor(canvas, { dpr = 1, samples = 4, shadow = 2048, taps = 12, soft = 2.0, any = false, day = DAY, look = {}, signs = [], keep = false } = {}) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !any, preserveDrawingBuffer: keep });
    if (!gl) throw new Error('WebGL2 is not available');
    Object.assign(this, { gl, canvas, day, q: { dpr, samples, shadow, soft, signs }, lk: { film: 1, veg: [1, 1, 1], dry: [-0.06, 0], wet: 0, con: 1.0, sat: 1.08, ...look } });
    const fix = (src) => src.replace(/\bTAPS\b/g, String(taps));
    this.prog = {};
    for (const k in S) this.prog[k] = program(gl, fix(S[k][0]), fix(S[k][1]), k);
    this.empty = gl.createVertexArray();
    this.noise = this.makeNoise();
  }

  async furnish(a) {
    const gl = this.gl, t0 = performance.now(), R = gl.REPEAT;
    this.treeC = await layers(gl, a.tc, a.trees.w, a.trees.h, a.trees.layers, { srgb: true }); this.treeN = await layers(gl, a.tn, a.trees.w, a.trees.h, a.trees.layers);
    this.groundC = await layers(gl, a.gc, a.ground.px, a.ground.px, a.ground.layers.length, { srgb: true, repeat: true }); this.groundN = await layers(gl, a.gn, a.ground.npx ?? a.ground.px, a.ground.npx ?? a.ground.px, a.ground.layers.length, { repeat: true });
    this.skies = {};
    for (const n in a.skies) this.skies[n] = { tex: picture(gl, a.skies[n], { wrapS: R }), ...a.sky[n] };
    this.kinds = a.trees.kinds;
    this.kindU = new Float32Array(48);
    for (const k of this.kinds) for (let i = 0; i < k.layers; i++) this.kindU.set([k.h, k.size, k.asp, 4 / k.asp], (k.layer + i) * 4);
    const t1 = performance.now();
    this.build();
    this.shadeA = shadowTarget(gl, this.q.shadow); this.shadeB = shadowTarget(gl, this.q.shadow);
    this.resize();
    Object.assign(this.times ?? (this.times = {}), { textures: t1 - t0, build: performance.now() - t1 });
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
    const gl = this.gl, land = (this.ground = buildLand()), works = buildWorks(land, { signs: this.q.signs }), farm = makeFarm(this.q.dpr > 0.9 ? 2048 : 1024);
    this.farm = picture(gl, farm.canvas, { srgb: true, wrapS: gl.REPEAT, wrapT: gl.REPEAT });
    const attrs = [[0, 3, gl.FLOAT, false, 0], [1, 4, gl.BYTE, true, 12], [2, 4, gl.UNSIGNED_BYTE, true, 16], [3, 2, gl.FLOAT, false, 20]];
    this.land = land.chunks.map((c) => ({ s0: c.s0, s1: c.s1, count: c.count, type: gl.UNSIGNED_SHORT, vao: vao(gl, [{ buf: buffer(gl, c.vertices), stride: 28, attrs }], c.indices) }));
    const fb = buffer(gl, land.far.vertices);
    this.farLand = land.far.rows.map((r) => ({ z0: r.z0, z1: r.z1, count: r.count, type: gl.UNSIGNED_INT, vao: vao(gl, [{ buf: fb, stride: 28, attrs }], r.indices) }));
    this.parts = [];
    for (const { shape, vertices, indices, groups } of works.parts) {
      const mesh = buffer(gl, vertices);
      for (const g of groups) this.parts.push({
        shape, boxy: shape === 'box' ? 1 : 0, s0: g.s0, s1: g.s1, n: indices.length, count: g.count,
        vao: vao(gl, [
          { buf: mesh, stride: 24, attrs: [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.FLOAT, false, 12]] },
          { buf: buffer(gl, new Uint8Array(g.data)), stride: 60, divisor: 1, attrs: [[2, 3, gl.FLOAT, false, 0], [3, 3, gl.FLOAT, false, 12], [4, 4, gl.FLOAT, false, 24], [5, 4, gl.UNSIGNED_BYTE, true, 40], [6, 4, gl.FLOAT, false, 44]] },
        ], indices),
      });
    }
    const r = works.ribbons;
    this.ribbons = { count: r.count, vao: vao(gl, [{ buf: buffer(gl, r.vertices), stride: 40, attrs: [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.FLOAT, false, 12], [2, 4, gl.FLOAT, false, 24]] }], r.indices) };
    this.waters = [[AT.river, RIVER_Y, waterStrip(river, -7600, 7600, 190)], [AT.gorge, GORGE_Y, waterStrip(gorge, -1900, 1500, 330)]].map(([s, level, w]) => ({ s, level, count: w.count, vao: vao(gl, [{ buf: buffer(gl, w.vertices), stride: 16, attrs: [[0, 4, gl.FLOAT, false, 0]] }], w.indices) }));
    this.pathTex = texture(gl, path.n, 1, { internal: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT, data: path.data, filter: gl.NEAREST });
    this.flora = plant(land, farm.spots, this.kinds, works.taken, works.cleared);
    for (const k of ['trees', 'shrubs', 'median', 'groves']) for (const g of this.flora[k]) g.vao = vao(gl, [{ buf: buffer(gl, new Uint8Array(g.data)), stride: 24, divisor: 1, attrs: [[0, 4, gl.FLOAT, false, 0], [1, 1, gl.FLOAT, false, 16], [2, 4, gl.UNSIGNED_BYTE, true, 20]] }]);
    this.makeTraffic();
  }

  /* cars and lorries, the train, and the machines that lay the road */
  makeTraffic() {
    const gl = this.gl, R = rng(7);
    const make = (mesh, list) => {
      const d = new Float32Array(list.flat()), at = buffer(gl, d);
      return { n: mesh.ix.length, count: list.length, at, vao: vao(gl, [
        { buf: buffer(gl, mesh.v), stride: 28, attrs: [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.FLOAT, false, 12], [2, 1, gl.FLOAT, false, 24]] },
        { buf: at, stride: 28, divisor: 1, attrs: [[3, 4, gl.FLOAT, false, 0], [4, 3, gl.FLOAT, false, 16]] }], mesh.ix) };
    };
    const two = (k, list) => ({ near: make(V[k], list), far: make(Few[k] ?? Few.car, list), all: new Float32Array(list.flat()), some: new Float32Array(list.length * 7) });    // drawn in full from near, in few shapes from afar
    const light = [[0.52, 0.53, 0.53], [0.55, 0.55, 0.53], [0.42, 0.44, 0.45], [0.20, 0.21, 0.22], [0.025, 0.028, 0.032], [0.30, 0.018, 0.016], [0.02, 0.06, 0.20], [0.50, 0.50, 0.48], [0.10, 0.11, 0.12], [0.16, 0.10, 0.06]];
    const heavy = [[0.42, 0.13, 0.02], [0.02, 0.10, 0.26], [0.50, 0.48, 0.42], [0.36, 0.035, 0.02], [0.03, 0.16, 0.12], [0.55, 0.38, 0.03]], boxes = [[0.46, 0.46, 0.43], [0.03, 0.12, 0.28], [0.40, 0.05, 0.03], [0.52, 0.53, 0.52], [0.06, 0.18, 0.10]], buses = [[0.50, 0.50, 0.48], [0.50, 0.08, 0.03], [0.05, 0.16, 0.34]];
    const lanes = [5.2, 9.35, 13.4], span = STEP * (path.n - 1), set = { car: [], sedan: [], suv: [], lorry: [], boxer: [], bus: [] }, any = (l) => l[Math.floor(R() * l.length)];
    for (const side of [-1, 1]) for (let lane = 0; lane < 3; lane++) {
      const pace = [30, 25, 19][lane]; let at = R() * 40;
      while (at < span) {
        const q = R(), kind = lane === 2 ? (q < 0.44 ? 'lorry' : q < 0.74 ? 'boxer' : q < 0.84 ? 'bus' : 'car') : lane === 1 ? (q < 0.30 ? 'car' : q < 0.52 ? 'sedan' : q < 0.82 ? 'suv' : q < 0.92 ? 'bus' : 'boxer') : q < 0.34 ? 'car' : q < 0.62 ? 'sedan' : 'suv';
        // traffic keeps left
        set[kind].push([at, -side * lanes[lane] + (R() - 0.5) * 0.5, side * pace, 1.12, ...any(kind === 'lorry' ? heavy : kind === 'boxer' ? boxes : kind === 'bus' ? buses : light)]);
        at += 24 + Math.pow(R(), 1.6) * (lane === 0 ? 190 : 130);
      }
    }
    this.lifters = [-1, 1].map((d) => [two('lifter', [[0, 0, d, 1, 0.3, 0.3, 0.3]]), two('barge', [[0, 0, d, 1, 0.3, 0.3, 0.3]])]);
    this.cars = Object.keys(set).map((k) => two(k, set[k]));
    this.crane = Object.fromEntries(['mast', 'jib'].map((k) => [k, two(k, [[0, 0, 1, 1, 0.5, 0.5, 0.5]])]));
    this.train = { coaches: two('coach', Array.from({ length: 11 }, (_, i) => [23.4 * (i + 1) - 1.6, 0, -1, 1, 0.022, 0.060, 0.19])), engine: two('engine', [[0, 0, -1, 1, 0.022, 0.060, 0.19]]) };
    const both = (list) => [-9.4, 9.4].flatMap((t) => list.map(([ds, dt, k]) => [ds, t + dt, 1, k, 0.4, 0.4, 0.4]));
    this.crew = [two('paver', both([[3.4, -3.2, 1.0], [-4.6, 3.6, 1.0]])), two('roller', both([[-19, -3.6, 1.05], [-31, 2.6, 1.05], [-52, -0.6, 1.05]])), two('tipper', both([[13.4, -3.2, 1.05], [5.4, 3.6, 1.05], [38, 2.4, 1.05], [70, -2.6, 1.05]])), two('gang', both([[-12, 5.6, 1.0], [24, -5.4, 1.0], [58, 5.0, 1.0]]))];
  }

  /** Which vehicles stand near enough to be drawn in full. */
  sortTraffic(eye, time, reach) {
    const gl = this.gl, span = STEP * (path.n - 1);
    for (const q of this.cars) {
      let a = 0, b = q.all.length;
      for (let i = 0; i < q.all.length; i += 7) {
        const s = S0 + mod(q.all[i] + q.all[i + 2] * time, span), p = path.at(s, q.all[i + 1]), near = Math.hypot(p.x - eye[0], p.z - eye[2], road(s) - eye[1]) < reach;
        q.some.set(q.all.subarray(i, i + 7), near ? a : (b -= 7)); if (near) a += 7;
      }
      q.near.count = a / 7; q.far.count = (q.all.length - b) / 7;
      gl.bindBuffer(gl.ARRAY_BUFFER, q.near.at); gl.bufferSubData(gl.ARRAY_BUFFER, 0, q.some.subarray(0, a));
      gl.bindBuffer(gl.ARRAY_BUFFER, q.far.at); gl.bufferSubData(gl.ARRAY_BUFFER, 0, q.some.subarray(b));
    }
  }

  resize(w = this.canvas.clientWidth, h = this.canvas.clientHeight) {
    const gl = this.gl, W = Math.max(2, Math.round(w * this.q.dpr)), H = Math.max(2, Math.round(h * this.q.dpr));
    if (this.w === W && this.h === H) return;
    this.w = this.canvas.width = W; this.h = this.canvas.height = H;
    for (const t of [this.scene, this.half, this.half2, this.g1, this.g1b, this.g1c, this.g2, this.g2b, this.sh1, this.sh2, this.mirror]) t && t.free();
    this.scene = sceneTarget(gl, W, H, this.q.samples);
    const T = (k) => target(gl, Math.max(2, Math.ceil(W / k)), Math.max(2, Math.ceil(H / k)));
    this.half = T(2); this.half2 = T(2); this.g1 = T(4); this.g1b = T(4); this.g1c = T(4); this.g2 = T(12); this.g2b = T(12); this.sh1 = T(1.6); this.sh2 = T(1.6);
    this.mirror = sceneTarget(gl, Math.ceil(W / 2), Math.ceil(H / 2), 0 + 1);
  }

  /** Where the camera, the sun and the air are at clock c, with the pointer (px, py in -1..1) and the frame's shape. */
  compose(c, px = 0, py = 0, tweak = {}) {
    const m = { ...moment(c), ...tweak }, aspect = this.w / this.h;
    const world = (s, r, u) => { const f = path.at(s, r); return [f.x, road(s) + u, f.z]; };
    // a tall screen stands further back, so the subject still fits its width
    const tall = m.raw ? 0 : clamp((1.5 - aspect) / 1.05), fov = m.fov * (1 + tall * 0.52);
    let eye0 = world(m.s, m.r, m.u), at = world(m.ls, m.lr, m.lu);
    if (this.look && this.look.k > 0.001) {                 // a word was pointed at: go and look at what it means
      const { to, near, from, k } = this.look, p = world(...to);
      at = add(at, mul(sub(p, at), k)); eye0 = from ? add(eye0, mul(sub(world(...from), eye0), k)) : add(eye0, mul(sub(p, eye0), near * k)); m.fo = lerp(m.fo, Math.hypot(...sub(p, eye0)), k);
    }
    if (m.clear) { const p = path.find(eye0[0], eye0[2]); eye0[1] = Math.max(eye0[1], this.ground.level(p.s, p.t) + m.clear); }
    if (m.square !== undefined) { const q = path.at(m.square); at = [eye0[0] + q.tx * 200, eye0[1], eye0[2] + q.tz * 200]; }      // straight at whatever stands across the road there
    const f = norm(sub(at, eye0)), r = norm([-f[2], 0, f[0]]);
    const eye = add(eye0, add(mul(r, px * (m.sway ?? 7)), [0, -py * (m.sway ?? 7) * 0.55, 0]));
    // the lens slides to leave room for words: beside them on a wide screen, above them on a tall one
    const wide = 1 - tall; m.sx = m.dx * wide; m.sy = (m.dy ?? 0) + (m.dx > 0 ? 0.26 : 0.10) * tall;
    const l = { ...light(m.h, this.day), ...(tweak.light || {}) }, bearing = path.at(m.s).h + (tweak.az ?? l.az) * TAU / 360, el = clamp(tweak.el ?? l.el, 1.2, 80) * TAU / 360;
    const sun = [Math.sin(bearing) * Math.cos(el), Math.sin(el), -Math.cos(bearing) * Math.cos(el)];
    return { m, l, eye, at, sun, bearing, fov: fov * TAU / 360, aspect, tall };
  }

  /** Where a place on the road (s, across, up) lands on the canvas, in CSS pixels, for the last frame drawn. */
  spot(s, t, u) { const f = path.at(s, t), p = [f.x, road(s) + u, f.z, 1], v = this.vp, c = [0, 1, 3].map((i) => v[i] * p[0] + v[i + 4] * p[1] + v[i + 8] * p[2] + v[i + 12]); return [(c[0] / c[2] * 0.5 + 0.5) * this.w / this.q.dpr, (0.5 - c[1] / c[2] * 0.5) * this.h / this.q.dpr]; }

  /** The two skies' light, turned to the sun's bearing and mixed: nine numbers per colour, in the map's own axes. */
  ambient(l, bearing) {
    const out = new Float32Array(27), s = Math.sin(bearing), c = Math.cos(bearing), s2 = Math.sin(2 * bearing), c2 = Math.cos(2 * bearing);
    for (const [q, w] of [[l.a, 1 - l.sky], [l.b, l.sky]]) {
      if (w <= 0) continue;
      const h = this.skies[q.sky].sh, k = w * l.amb;
      for (let i = 0; i < 3; i++) {
        const v = h.map((x) => x[i]), o = [v[0], v[1], v[2] * c - v[3] * s, v[2] * s + v[3] * c, v[5] * s + v[4] * c, v[5] * c - v[4] * s, v[6], v[7] * c2 - v[8] * s2, v[8] * c2 + v[7] * s2];
        for (let n = 0; n < 9; n++) out[n * 3 + i] += o[n] * k;
      }
    }
    return out;
  }

  frame({ clock = 0, works, front, train, draw = 0, ink = [1, 0.93, 0.78], inkA = 1, curtain = 0, cloth = '#17393f', time = 0, px = 0, py = 0, veil = 0, veilColor = [1, 1, 1], tweak, dof = 1 } = {}) {
    const gl = this.gl, { m, l, eye, at, sun, bearing, fov, aspect, tall } = this.compose(clock, px, py, tweak), pr = this.prog, lk = this.lk;
    this.now = { m, sun, eye, at, tall };
    const wc = works ?? clock, building = wc < -2.001;                       // the works can stand at another moment than the camera
    const f = front ?? m.f, view = lookAt(eye, at), proj = perspective(fov, aspect, NEAR, FAR);
    proj[8] = -m.sx; proj[9] = -m.sy;
    const vp = matMul(proj, view), inv = matInv(vp);
    this.vp = vp;

    /* what the sun sees: close up around the camera's subject, and widely */
    const dir = norm(sub(at, eye)), flat = norm([dir[0], 0, dir[2]]), res = this.q.shadow;
    const sunView = (R, c0) => {
      const lv = lookAt(add(c0, mul(sun, 1800)), c0, Math.abs(sun[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]), tx = (2 * R) / res, o = xform(lv, [0, 0, 0]);
      lv[12] -= o[0] - Math.round(o[0] / tx) * tx; lv[13] -= o[1] - Math.round(o[1] / tx) * tx;    // whole texels, so shadows do not crawl
      return matMul(ortho(-R, R, -R, R, 100, 3500), lv);
    };
    const focus = (R, k) => { const c = add(eye, mul(flat, k)); c[1] = road(m.s) - 14; return sunView(R, c); };
    const RA = m.sa ?? 130, RB = m.sh, sA = focus(RA, m.ka ?? RA * 1.05), sB = focus(RB, RB * 0.84);

    const back = m.back ?? m.s - 220, ahead = m.s + 2600, seen = (q) => q.s1 > back && q.s0 < ahead, seenB = (q) => q.b > back && q.a < ahead;
    const sunny = (R) => (q) => (q.s1 ?? q.b) > Math.min(m.s - 260, back) && (q.s0 ?? q.a) < m.s + R * 2.2;
    const roadU = [S0, STEP, path.n, time], kinds = this.kindU;
    const trees = (p, list) => { for (const g of list) { gl.bindVertexArray(g.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.count); } };
    const reach = this.h / this.q.dpr / (2 * Math.tan(fov / 2)) / (this.q.lod ?? 3);
    this.sortTraffic(eye, time, reach);
    const drawTraffic = (p, base) => {
      const set = (rel, line, frontAt, drop = 0, stop = 1e6) => p.set({ uRel: rel, uLine: line, uFront: frontAt, uDrop: drop, uStop: stop });
      p.use({ ...base, uPath: this.pathTex, uRoad: roadU });
      const here = (s) => { const p = path.at(s, 0); return Math.hypot(p.x - eye[0], p.z - eye[2], road(s) - eye[1]) < reach + 40 ? 'near' : 'far'; };
      set(0, [0, 0], f); for (const q of this.cars) { if (q.near.count) this.inst(q.near); if (q.far.count) this.inst(q.far); }
      if (f < 6400 && (!building || f > 336)) { set(1, [0, 0], f, 0, building ? AT.valley[1] + 36 : clock < 2.965 ? AT.abut[0] - 4 : 1e6); const k = here(f); for (const q of this.crew) this.inst(q[k]); }
      for (const g of rigs(this.ground, clock)) { const [lifter, barge] = this.lifters[g.d < 0 ? 0 : 1], k = here(g.s); set(1, [0, -0.45], g.s, g.drop); this.inst(lifter[k]); if (g.barge != null) { set(1, [0, RIVER_Y - road(g.barge)], g.barge); this.inst(barge[k]); } }
      if (building) {
        const r = valleyRigs(wc);
        for (const g of r.frames) { set(1, [0, -0.45], g.s, g.drop); this.inst(this.lifters[g.d < 0 ? 0 : 1][0].near); }
        if (r.cranes > 0) for (const [j, s] of AT.pylons.entries()) { const y = (r.cranes - 1) * 170; set(1, [-15, y], s + 13); this.inst(this.crane.mast.near); p.set({ uSwing: 0.8 + j * 1.9 + 0.55 * Math.sin(time * 0.10 + j * 2.1) }); this.inst(this.crane.jib.near); p.set({ uSwing: 0 }); }
      }
      const run = train ?? this.trainAt(clock, time);
      if (run != null) { set(1, [-46, -2.46], run); this.inst(this.train.engine[here(run)]); set(1, [-46, -2.46], run, 0, AT.rail[1] + 60); this.inst(this.train.coaches[here(Math.max(run + 20, Math.min(run + 240, m.s)))]); }
    };

    gl.bindVertexArray(null);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    for (const [t, svp, R] of [[this.shadeA, sA, RA], [this.shadeB, sB, RB]]) {
      const inSun = sunny(R);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
      gl.viewport(0, 0, res, res);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.polygonOffset(1.8, 4);
      pr.landDepth.use({ uVP: svp });
      for (const q of this.land) if (inSun(q)) { gl.bindVertexArray(q.vao); gl.drawElements(gl.TRIANGLES, q.count, q.type, 0); }
      gl.bindVertexArray(this.ribbons.vao);
      pr.partDepth.use({ uVP: svp, uClock: wc });
      for (const q of this.parts) if (inSun(q)) this.inst(q);
      pr.treeDepth.use({ uVP: svp, uToSun: [...sun, 1], uEye: eye, uKinds: kinds, uTreeC: this.treeC, uGrow: -1e6 });
      trees(pr.treeDepth, this.flora.trees.filter(inSun)); if (R < 300) trees(pr.treeDepth, this.flora.shrubs.filter(inSun));
      drawTraffic(pr.trafficDepth, { uVP: svp });
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);

    const env = {
      uCam: eye, uSun: sun, uSunCol: l.sun, uSH: this.ambient(l, bearing), uSkyA: this.skies[l.a.sky].tex, uSkyB: this.skies[l.b.sky].tex, uSkyAt: [bearing, bearing, l.sky, l.sky_k],
      uFog: [m.haze ?? l.haze, 1 / 520, road(m.s) - 10, l.blue], uMist: [m.mt, m.md, 26, time], uGrade: [l.expo, lk.con * (l.con ?? 1), lk.sat * (l.sat ?? 1), l.warm], uTint: l.tint, uNight: l.night, uNoise: this.noise,
      uShadeA: this.shadeA.tex, uShadeB: this.shadeB.tex, uShadowA: sA, uShadowB: sB, uShade: [1 / res, this.q.soft * 1.4, 1 / res, this.q.soft], uClock: wc, uRaw: 0, uFilm: lk.film ?? 0,
      uWashTop: [...l.top, l.wash], uWashLow: l.low, uGroundC: this.groundC, uGroundN: this.groundN, uVeg: lk.veg, uDry: [...lk.dry, 0], uWet: lk.wet, uFront: f, uLampFrom: 4700,
    };
    const scene = (vpX, eyeX, inRange, mirrored) => {
      const e = { ...env, uVP: vpX };
      pr.land.use({ ...e, uFarm: this.farm, uTurn: [Math.cos(TURN), Math.sin(TURN), FARM, 0] });
      for (const q of this.land) if (inRange(q)) { gl.bindVertexArray(q.vao); gl.drawElements(gl.TRIANGLES, q.count, q.type, 0); }
      for (const q of this.farLand) if (mirrored ? mirrored(q) : this.ahead(q, eye, flat)) { gl.bindVertexArray(q.vao); gl.drawElements(gl.TRIANGLES, q.count, q.type, 0); }
      pr.ribbon.use(e);
      gl.bindVertexArray(this.ribbons.vao); gl.drawElements(gl.TRIANGLES, this.ribbons.count, gl.UNSIGNED_INT, 0);
      pr.part.use(e);
      for (const q of this.parts) if (inRange(q)) { pr.part.set({ uBoxy: q.boxy }); this.inst(q); }
      drawTraffic(pr.traffic, e);
      if (!mirrored) { gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.colorMask(true, true, true, false); }
      pr.tree.use({ ...e, uEye: eyeX, uToSun: [0, 0, 0, 0], uKinds: kinds, uTreeC: this.treeC, uTreeN: this.treeN, uGrow: -1e6 });
      trees(pr.tree, this.flora.trees.filter(mirrored ? inRange : seenB)); trees(pr.tree, this.flora.shrubs.filter(mirrored ? inRange : seenB));
      if (!mirrored) { trees(pr.tree, this.flora.groves.filter((g) => this.ahead({ z0: g.b, z1: g.a }, eye, flat))); pr.tree.set({ uGrow: f - 40 }); trees(pr.tree, this.flora.median.filter(seenB)); }
      gl.colorMask(true, true, true, true); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    };

    /* what the river mirrors: the bridge and the banks, seen from below the water */
    const near = this.waters.reduce((a, b) => (Math.abs(m.s + 200 - a.s) < Math.abs(m.s + 200 - b.s) ? a : b)), mirrored = Math.abs(m.s - near.s) < 1000;
    if (mirrored) {
      const L = near.level, under = [eye[0], 2 * L - eye[1], eye[2]], vm = matMul(view, new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * L, 0, 1])), iv = matInv(vm), P = proj.slice();
      const C = [0, 1, 2, 3].map((i) => iv[i * 4 + 1] - (L - 0.15) * iv[i * 4 + 3]), sg = Math.sign, q = [(sg(C[0]) + P[8]) / P[0], (sg(C[1]) + P[9]) / P[5], -1, (1 + P[10]) / P[14]], k = 2 / (C[0] * q[0] + C[1] * q[1] + C[2] * q[2] + C[3] * q[3]);
      P[2] = C[0] * k; P[6] = C[1] * k; P[10] = C[2] * k + 1; P[14] = C[3] * k;          // nothing below the water is drawn
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.mirror.fbo); gl.viewport(0, 0, this.mirror.w, this.mirror.h);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      const at = path.at(near.s), wide = (q) => q.z1 > at.z - 1500 && q.z0 < at.z + 1500, mist = env.uMist, fog = env.uFog;   // the far walls of the valley too, and no mist: the camera is under the water
      env.uRaw = 1; env.uCam = under; env.uMist = [mist[0], 0, mist[2], mist[3]]; env.uFog = [fog[0] * 0.6, fog[1], fog[2], fog[3]];
      scene(matMul(P, vm), under, (g) => (g.s1 ?? g.b) > near.s - 460 && (g.s0 ?? g.a) < near.s + 620, wide);
      env.uRaw = 0; env.uCam = eye; env.uMist = mist; env.uFog = fog;
      this.mirror.resolve();
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene.fbo);
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    scene(vp, eye, seen, false);
    for (const q of this.waters) {
      const k = mirrored && q === near;
      pr.water.use({ ...env, uVP: vp, uLevel: q.level, uLevel2: q.level, uMirror: k ? this.mirror.color : this.noise, uMirrorK: k ? 1 : 0, uSize: [this.w, this.h] });
      gl.bindVertexArray(q.vao); gl.drawElements(gl.TRIANGLES, q.count, gl.UNSIGNED_SHORT, 0);
    }
    gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
    pr.sky.use({ ...env, uInv: inv });
    gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (curtain > 0) {                                        // a plain colour in front of the land, but behind the lines of light
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
      pr.curtain.use({ uCol: (this.cloth ??= {})[cloth] ??= paint(cloth), uK: curtain }); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    }
    if (building && draw > 0) {                               // the design, in lines of light, wherever nothing stands yet
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
      pr.ghost.use({ uVP: vp, uClock: wc, uInk: [...ink, inkA], uDraw: draw });
      const lines = () => { for (const q of this.parts) if (q.s0 < 1260 && q.s1 > 300 && ['box', 'taper', 'rod'].includes(q.shape)) { pr.ghost.set({ uBoxy: q.shape === 'rod' ? 0 : 1, uTaper: q.shape === 'taper' ? 0.62 : 1 }); this.inst(q); } };
      if (curtain < 1) lines();
      if (curtain > 0) { gl.disable(gl.DEPTH_TEST); pr.ghost.set({ uInk: [...ink, inkA * curtain] }); lines(); gl.enable(gl.DEPTH_TEST); }      // with the curtain down there is nothing for a line to hide behind
      gl.disable(gl.BLEND);
    }
    gl.depthMask(true); gl.depthFunc(gl.LESS);
    this.scene.resolve();

    /* contact shade, softness out of focus, light that spills */
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.empty);
    const pass = (p, to, u) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fbo : null); gl.viewport(0, 0, to ? to.w : this.w, to ? to.h : this.h); p.use(u); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const twice = (src, a, b, k = 1) => { pass(pr.blur, b, { uTex: src, uStep: [k / a.w, 0] }); pass(pr.blur, a, { uTex: b.tex, uStep: [0, k / a.h] }); };
    const hv = Math.tan(fov / 2);
    pass(pr.shade, this.sh1, { uDepth: this.scene.depth, uClip: [NEAR, FAR], uProj: [hv * aspect, hv, m.sx, m.sy] });
    twice(this.sh1.tex, this.sh1, this.sh2, 0.8);
    twice(this.scene.color, this.half, this.half2, 1.15);
    pass(pr.glow, this.g1b, { uTex: this.scene.color, uStep: [1 / this.w, 1 / this.h] });
    twice(this.g1b.tex, this.g1, this.g1c, 1);
    twice(this.g1.tex, this.g2, this.g2b, 1); twice(this.g2.tex, this.g2, this.g2b, 1.6);
    pass(pr.finish, null, {
      uTex: this.scene.color, uSoftTex: this.half.tex, uGlowTex: this.g1.tex, uGlowTex2: this.g2.tex, uDepth: this.scene.depth, uShadeTex: this.sh1.tex, uClip: [NEAR, FAR],
      uLens: [m.fo, m.fo * 1.1, dof, (time * 24) % 97], uVeil: veilColor, uVeilK: veil, uGlowK: 0.8, uShadeK: (this.lk.shade ?? 0.85) * (1 - curtain), uTone: this.lk.tone ?? 0.9,
    });
  }

  /** Whether a strip of the map (z0 nearer the start, z1 nearer the end) can be in the picture. */
  ahead(q, eye, flat) { const lo = Math.min(q.z0, q.z1), hi = Math.max(q.z0, q.z1); return flat[2] < 0 ? lo < eye[2] + 700 : hi > eye[2] - 700; }

  /** The train runs once the wires are up: where its front is, relative to nothing but the alignment. */
  trainAt(clock, time) {
    if (clock < 3.62 || clock > 4.7) return null;
    const run = 1180, at = mod(time * 34 + 380, run); return AT.rail[1] + 20 - at;
  }

  inst(q) {
    const gl = this.gl;
    gl.bindVertexArray(q.vao);
    gl.drawElementsInstanced(gl.TRIANGLES, q.n, gl.UNSIGNED_SHORT, 0, q.count);
  }
}
