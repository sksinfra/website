/*
 * An architect's model, drawn live: contour plates, roads, houses and trees that put themselves together, under one warm
 * lamp. The canvas is transparent; the table it stands on is the page. Used for the five projects and for the table scene.
 */
import { TAU, add, clamp, cross, lerp, lookAt, matInv, matMul, mod, mul, noise, norm, ortho, perspective, qFromUp, qMul, qYaw, rng, smooth, sub, xform } from '../real/math.js';
import { buffer, program, sceneTarget, shadowTarget, target, texture, vao } from '../real/gl.js';

/* what a surface is made of */
export const M = { plaster: 0, wood: 1, metal: 2, windows: 3, lamp: 4, leaf: 5, water: 6, sheet: 7, asphalt: 8, field: 9, solar: 10, paper: 11, leather: 12, glass: 13, drawing: 14, table: 16, floor: 17 };
/* what a strip is */
export const R = { road: 0, lane: 1, rail: 2, water: 3, kerb: 4, edge: 5, dashes: 6, wire: 7, drain: 8, track: 9 };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/* ---- unit solids, one across, centred ---- */
function solids() {
  const flat = (faces) => { const v = [], ix = []; for (const f of faces) { const u = sub(f[1], f[0]), w = sub(f[f.length - 1], f[0]), n = norm(cross(u, w)), o = v.length / 6; for (const p of f) v.push(...p, ...n); for (let i = 1; i < f.length - 1; i++) ix.push(o, o + i, o + i + 1); } return { v, ix }; };
  const h = 0.5, box = (t = 0.5) => { const B = [[-h, -h, -h], [h, -h, -h], [h, -h, h], [-h, -h, h]], T = [[-t, h, -t], [t, h, -t], [t, h, t], [-t, h, t]]; return flat([[T[3], T[2], T[1], T[0]], B, ...[0, 1, 2, 3].map((i) => [B[(i + 1) % 4], B[i], T[i], T[(i + 1) % 4]])]); };
  const cyl = (n, top = 1, cap = true) => {
    const v = [], ix = [], k = (1 - top) * 0.5;
    for (let i = 0; i <= n; i++) { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a), l = Math.hypot(1, k); v.push(c * h, -h, s * h, c / l, k / l, s / l, c * h * top, h, s * h * top, c / l, k / l, s / l); if (i < n) { const o = i * 2; ix.push(o, o + 1, o + 3, o, o + 3, o + 2); } }
    if (cap) for (const y of [h, -h]) { const o = v.length / 6, r = y > 0 ? h * top : h; v.push(0, y, 0, 0, y * 2, 0); for (let i = 0; i <= n; i++) { const a = i / n * TAU; v.push(Math.cos(a) * r, y, Math.sin(a) * r, 0, y * 2, 0); if (i < n) ix.push(o, o + (y > 0 ? 2 : 1) + i, o + (y > 0 ? 1 : 2) + i); } }
    return { v, ix };
  };
  const ball = (Q, S, lump = 0) => {
    const v = [], ix = [], at = (a, b) => { const n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)], r = 0.5 * (1 + lump * (noise(n[0] * 2.3 + 9, n[1] * 2.3 + n[2] * 1.9 + 5) - 0.5) + lump * 0.7 * (noise(n[2] * 4.6 + 3, n[0] * 4.1 - n[1] * 3.7 + 8) - 0.5)); return mul(n, r); };
    for (let r = 0; r <= Q; r++) for (let q = 0; q <= S; q++) {
      const a = r / Q * Math.PI, b = q / S * TAU, p = at(a, b), e = 0.02; let n = lump && r > 0 && r < Q ? norm(cross(sub(at(a, b + e), p), sub(at(a + e, b), p))) : norm(p);
      if (n[0] * p[0] + n[1] * p[1] + n[2] * p[2] < 0) n = mul(n, -1);
      v.push(...p, ...n); if (r < Q && q < S) { const o = r * (S + 1) + q; ix.push(o, o + 1, o + S + 2, o, o + S + 2, o + S + 1); }
    }
    return { v, ix };
  };
  const a = [-h, -h, -h], b = [h, -h, -h], c = [h, -h, h], d = [-h, -h, h], e = [0, h, -h], f = [0, h, h], g = [-h, h, -h], i = [-h, h, h];
  return { box: box(), taper: box(0.32), cyl: cyl(28), disc: cyl(160), rod: cyl(8, 1, false), cone: cyl(24, 0.02, false), cup: cyl(28, 0.72), ball: ball(14, 22), tuft: ball(12, 18, 0.62), gable: flat([[d, f, e, a], [b, e, f, c], [a, e, b], [c, f, d]]), saw: flat([[d, i, g, a], [b, g, i, c], [a, g, b], [c, i, d]]) };
}

/* ---- lines through points ---- */
export function line(pts, { closed = false, step = 0.5 } = {}) {
  const n = pts.length, dim = 3, P = pts.map((p) => [p[0], p[2] ?? 0, p[1]]), at = (i) => closed ? P[mod(i, n)] : P[clamp(i, 0, n - 1)], raw = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < 24; k++) {
    const t = k / 24, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    raw.push([0, 1, 2].slice(0, dim).map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
  }
  raw.push(closed ? raw[0] : P[n - 1]);
  const cum = [0]; for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][2] - raw[i - 1][2]));
  const L = cum[cum.length - 1], m = Math.max(2, Math.round(L / step)), x = new Float32Array(m + 1), y = new Float32Array(m + 1), z = new Float32Array(m + 1);
  for (let i = 0, j = 0; i <= m; i++) { const d = i / m * L; while (j < raw.length - 2 && cum[j + 1] < d) j++; const t = clamp((d - cum[j]) / (cum[j + 1] - cum[j] || 1)); x[i] = lerp(raw[j][0], raw[j + 1][0], t); y[i] = lerp(raw[j][1], raw[j + 1][1], t); z[i] = lerp(raw[j][2], raw[j + 1][2], t); }
  const o = {
    L, m, x, y, z, closed,
    /** Place and direction at distance d, moved t to the right. */
    at(d, t = 0) { const q = closed ? mod(d, L) : clamp(d, 0, L), f = q / L * m, i = Math.min(m - 1, Math.floor(f)), k = f - i, j = closed ? [mod(i - 1, m), i, i + 1, mod(i + 2, m)] : [Math.max(0, i - 1), i, i + 1, Math.min(m, i + 2)]; const tx = lerp(x[j[2]] - x[j[0]], x[j[3]] - x[j[1]], k), tz = lerp(z[j[2]] - z[j[0]], z[j[3]] - z[j[1]], k), l = Math.hypot(tx, tz) || 1, X = tx / l, Z = tz / l; return { x: lerp(x[i], x[i + 1], k) - Z * t, y: lerp(y[i], y[i + 1], k), z: lerp(z[i], z[i + 1], k) + X * t, tx: X, tz: Z, rx: -Z, rz: X, yaw: Math.atan2(X, Z), slope: (y[i + 1] - y[i]) / (L / m) }; },
    /** Distance from a point to the line, and where along it. */
    near(px, pz) { let b = 1e9, k = 0; for (let i = 0; i <= m; i += 1) { const d = (x[i] - px) ** 2 + (z[i] - pz) ** 2; if (d < b) { b = d; k = i; } } return { d: Math.sqrt(b), s: k / m * L, y: y[k] }; },
    each(f) { for (let i = 0; i <= m; i++) f(i, i / m * L); return o; },
    /** Lays the line on a height function, evened out over a window. */
    drape(h, win = 8, up = 0) { const w = Math.max(1, Math.round(win / (L / m))), s = Array.from({ length: m + 1 }, (_, i) => h(x[i], z[i])); for (let r = 0; r < 3; r++) { const q = s.slice(); for (let i = 0; i <= m; i++) { let a = 0, c = 0; for (let k = -w; k <= w; k += Math.max(1, w >> 2)) { const j = closed ? mod(i + k, m) : i + k; if (j >= 0 && j <= m) { a += q[j]; c++; } } s[i] = a / c; } } for (let i = 0; i <= m; i++) y[i] = s[i] + up; return o; },
  };
  return o;
}

/** Collects what a model is made of. Everything is given in the model's own units; the round base is `r` across the middle. */
export class Kit {
  constructor({ r = 60, seed = 1, step = 1.1 } = {}) { Object.assign(this, { r, step, R: rng(seed), parts: {}, strips: [], movers: [], cuts: [], plates: null, water: null, clock: 5 }); for (const k of ['box', 'taper', 'cyl', 'disc', 'rod', 'cone', 'cup', 'ball', 'tuft', 'gable', 'saw']) this.parts[k] = []; }
  /** at: seconds until it arrives; dur; lift: height it is lowered from (0: it grows out of the ground). */
  put(shape, pos, size, q, col, mat = 0, at = 0, dur = 0.5, lift = 0, foot = 0) { this.parts[shape].push([...pos, ...size, ...(q ?? [0, 0, 0, 1]), ...(typeof col === 'string' ? rgb(col) : col), mat, at, dur, lift, foot]); return this; }
  box(x, y, z, w, h, d, yaw, col, mat, at, dur, lift) { return this.put('box', [x, y + h / 2, z], [w, h, d], qYaw(yaw), col, mat, at, dur, lift, y); }
  /** A bar between two points. */
  bar(a, b, w, col, mat = 2, at = 0, dur = 0.5, lift = 0, shape = 'rod') { const d = sub(b, a), l = Math.hypot(...d); return this.put(shape, mul(add(a, b), 0.5), [w, l, w], qFromUp(d), col, mat, at, dur, lift, Math.min(a[1], b[1])); }
  tree(x, y, z, s, at = 1.6, tone) { const R = this.R, c = tone ?? ['#8d9a7b', '#7f9184', '#a39a6a', '#c49a4e', '#6f8780'][Math.floor(R() * 5)]; this.put('rod', [x, y + s * 0.3, z], [s * 0.13, s * 0.6, s * 0.13], null, '#8a6a48', 1, at, 0.4); this.put('tuft', [x, y + s * 0.95, z], [s * lerp(0.85, 1.05, R()), s * lerp(0.85, 1.1, R()), s * lerp(0.85, 1.05, R())], qYaw(R() * TAU), c, M.leaf, at + 0.08, 0.55); return this; }
  cypress(x, y, z, s, at = 1.6) { this.put('tuft', [x, y + s * 0.85, z], [s * 0.5, s * 1.7, s * 0.5], qYaw(this.R() * TAU), '#7b8f83', M.leaf, at, 0.5); return this; }
  /** A house with a flat roof, a parapet and what stands on it. */
  house(x, y, z, w, d, h, yaw, at = 1.4, col) {
    const R = this.R, c = col ?? ['#f7eedd', '#f1e4cb', '#fbf5e8', '#ead9bb', '#f3e2cf', '#dfe3da', '#edcfae'][Math.floor(R() * 7)], cs = Math.cos(yaw), sn = Math.sin(yaw), T = (a, b) => [x + a * cs + b * sn, z - a * sn + b * cs];
    this.box(x, y, z, w, h, d, yaw, c, M.windows, at, 0.55); this.box(x, y + h, z, w + 0.10, 0.10, d + 0.10, yaw, '#fffaf0', 0, at + 0.18, 0.4);
    if (R() < 0.6) { const [a, b] = T((R() - 0.5) * w * 0.45, (R() - 0.5) * d * 0.45); this.box(a, y + h + 0.1, b, w * 0.34, 0.55, d * 0.3, yaw, c, 0, at + 0.26, 0.4); }
    if (R() < 0.45) { const [a, b] = T((R() - 0.5) * w * 0.6, (R() - 0.5) * d * 0.6); this.put('cyl', [a, y + h + 0.42, b], [0.42, 0.6, 0.42], null, '#2a4a50', 0, at + 0.3, 0.4); }
    return this;
  }
  /** A strip swept along a line. t0..t1 when it is laid, from its start to its end. */
  strip(ln, w, style, { off = 0, up = 0, thick = 0.5, t0 = 0.6, t1 = 2.4, from = 0, to = 1, lift = 0, amber = 0, every = 1 } = {}) { this.strips.push({ ln, w, style, off, up, thick, t0, t1, from, to, lift, amber, every }); return this; }
  /** A road that is part of the works (four lanes with a median, or two), or one that was there before. */
  road(ln, { w = 5.0, old = false, median = !old && w > 4.4, t0 = 0.8, t1 = 2.6, kerb = !old, cut = true, piers = true, from = 0, to = 1, barrier = false } = {}) {
    if (cut) this.cuts.push({ ln, w: w + 1.0, deep: old ? 0.10 : 0.34, from, to });
    this.strip(ln, w, old ? R.lane : R.road, { t0, t1, thick: old ? 0.22 : 0.62, from, to });
    if (kerb) for (const s of [-1, 1]) this.strip(ln, 0.24, R.kerb, { off: s * (w / 2 + 0.05), up: 0.16, thick: 0.75, t0: t0 + 0.12, t1: t1 + 0.12, from, to });
    if (median) this.strip(ln, 0.42, R.edge, { up: 0.20, thick: 0.3, t0: t0 + 0.12, t1: t1 + 0.12, from, to });
    if (piers) this.piers = (this.piers ?? []).concat({ ln, w, t0, t1, from, to });
    return this;
  }
  /** Traffic on a line: cars, vans and lorries, keeping left. */
  traffic(ln, { n = 10, w = 5, speed = 5, after = 2.8, from = 0, to = 1, lanes = 2, big = 0.4, both = true } = {}) {
    const R = this.R, gap = ln.L * (to - from) / Math.max(1, n);
    for (const dir of both ? [1, -1] : [1]) for (let i = 0; i < n; i++) {
      const lane = lanes > 1 && R() < 0.45 ? 1 : 0, off = lanes > 1 ? lerp(w * 0.16, w * 0.36, lane) : w * 0.24, kind = R() < big * (lane ? 0.55 : 1.4) ? (R() < 0.5 ? 'lorry' : 'van') : 'car';
      this.movers.push({ ln, d: (i + R() * 0.6) * gap, off: -dir * off, v: dir * speed * (lane ? 0.8 : 1), kind, col: ['#fbf3e2', '#e8a13a', '#f7f2e8', '#c9583a', '#fbf3e2', '#3f747c', '#e9dfcc'][Math.floor(R() * 7)], after, from, to });
    }
    return this;
  }
  wire(a, b, sag, { t0 = 2, t1 = 2.6, w = 0.10, live = 1, phase = 0, n = 14 } = {}) { const p = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return add(add(a, mul(sub(b, a), t)), [0, -sag * 4 * t * (1 - t), 0]); }); (this.wires ??= []).push({ p, w, t0, t1, live, phase }); return this; }
}

/* ---- contour plates: the ground cut into sheets of equal thickness, round the edge of a disc ---- */
function plates(kit) {
  const { r, step, cuts, ground } = kit, N = kit.cells ?? 150, d = 2 * r / N, H = new Float32Array((N + 1) ** 2), raw = ground.h;
  const tone = (x, z) => {
    let h = raw(x, z);
    for (const c of cuts) { const q = c.ln.near(x, z), f = q.s / c.ln.L; if (f < c.from - 0.005 || f > c.to + 0.005) continue; const in_ = 1 - smooth(c.w * 0.5, c.w * 0.5 + (c.bank ?? 3.2), q.d); if (in_ <= 0) continue; const want = q.y - c.deep; if (h > want) h = lerp(h, want, in_); else if (want - h < (kit.span ?? 2.6)) h = lerp(h, want, in_); }
    return h;
  };
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = tone(-r + i * d, -r + j * d);
  const v = [], ix = [], inside = r * r, lo = Math.floor(Math.min(...H) / step), hi = Math.ceil(Math.max(...H) / step);
  const put = (p, y, n, lvl, wall) => { v.push(p[0], y, p[1], ...n, lvl, wall); return v.length / 8 - 1; };
  const clip = (poly, f) => { const o = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b); if (fa >= 0) o.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); o.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]); } } return o; };
  const base = (kit.base ?? -1.3);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [-r + a * d, -r + b * d, H[b * (N + 1) + a]]);
    if (q.every((p) => p[0] ** 2 + p[1] ** 2 > inside * 1.04)) continue;
    const edge = q.some((p) => p[0] ** 2 + p[1] ** 2 > inside * 0.985);
    for (let tri of (i + j) % 2 ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [[q[0], q[1], q[3]], [q[1], q[2], q[3]]]) {
      if (edge) { tri = clip(tri, (p) => inside - p[0] ** 2 - p[1] ** 2); if (tri.length < 3) continue; }
      const a = Math.floor(Math.min(...tri.map((p) => p[2])) / step), b = Math.floor(Math.max(...tri.map((p) => p[2])) / step);
      for (let l = a; l <= b; l++) {
        let c = l > a ? clip(tri, (p) => p[2] - l * step) : tri;
        if (l > a) for (let k = 0; k < c.length; k++) {         // the cut face along the contour
          const p = c[k], s = c[(k + 1) % c.length]; if (Math.abs(p[2] - l * step) > 1e-4 || Math.abs(s[2] - l * step) > 1e-4) continue;
          const g = [-(s[1] - p[1]), s[0] - p[0]], L = Math.hypot(...g); if (L < 1e-5) continue; let n = [g[0] / L, 0, g[1] / L]; const mid = c.reduce((o, w) => [o[0] + w[0] / c.length, o[1] + w[1] / c.length], [0, 0]); if (n[0] * (mid[0] - p[0]) + n[2] * (mid[1] - p[1]) > 0) n = [-n[0], 0, -n[2]];
          const o = put(p, (l - 1) * step, n, l, 1); put(s, (l - 1) * step, n, l, 1); put(s, l * step, n, l, 1); put(p, l * step, n, l, 1); ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
        }
        if (l < b) c = clip(c, (p) => (l + 1) * step - p[2]);
        if (c.length < 3) continue;
        const o = v.length / 8; for (const p of c) put(p, l * step, [0, 1, 0], l, 0); for (let k = 1; k < c.length - 1; k++) ix.push(o, o + k, o + k + 1);
      }
    }
  }
  const level = (x, z) => { const u = clamp((x + r) / d, 0, N - 1e-3), w = clamp((z + r) / d, 0, N - 1e-3), i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j, at = (p, q) => H[(j + q) * (N + 1) + i + p]; return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b; };
  // the rim: every sheet shows its edge
  const E = 720; for (let i = 0; i < E; i++) { const a0 = i / E * TAU, a1 = (i + 1) / E * TAU, p = [Math.cos(a0) * r, Math.sin(a0) * r], s = [Math.cos(a1) * r, Math.sin(a1) * r], l = Math.floor(level((p[0] + s[0]) / 2 * 0.996, (p[1] + s[1]) / 2 * 0.996) / step); for (let k = Math.floor(base / step); k <= l; k++) { const o = put(p, Math.max(base, (k - 1) * step), [Math.cos(a0), 0, Math.sin(a0)], k, 1); put(s, Math.max(base, (k - 1) * step), [Math.cos(a1), 0, Math.sin(a1)], k, 1); put(s, k * step, [Math.cos(a1), 0, Math.sin(a1)], k, 1); put(p, k * step, [Math.cos(a0), 0, Math.sin(a0)], k, 1); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); } }
  if (kit.water != null) { const y = kit.water, o = v.length / 8, S = 96; put([0, 0], y, [0, 1, 0], lo, 2); for (let i = 0; i <= S; i++) { const a = i / S * TAU; put([Math.cos(a) * (r - 0.02), Math.sin(a) * (r - 0.02)], y, [0, 1, 0], lo, 2); if (i < S) ix.push(o, o + i + 2, o + i + 1); } for (let i = 0; i < S * 4; i++) { const a0 = i / S / 4 * TAU, a1 = (i + 1) / S / 4 * TAU, k = v.length / 8, n0 = [Math.cos(a0), 0, Math.sin(a0)], n1 = [Math.cos(a1), 0, Math.sin(a1)]; if (level(n0[0] * r * 0.996, n0[2] * r * 0.996) >= y) continue; put([n0[0] * r, n0[2] * r], base, n0, lo, 3); put([n1[0] * r, n1[2] * r], base, n1, lo, 3); put([n1[0] * r, n1[2] * r], y, n1, lo, 3); put([n0[0] * r, n0[2] * r], y, n0, lo, 3); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); } }
  return { vertices: new Float32Array(v), indices: new Uint32Array(ix), level, top: (x, z) => Math.max(Math.floor(level(x, z) / step + 1e-4) * step, kit.water ?? -1e9), lo, hi };
}

function strips(kit) {
  const v = [], ix = [], push = (p, n, u, s, style, w, t, a) => { v.push(...p, ...n, u, s, style, w, t, a); return v.length / 12 - 1; };
  for (const q of kit.strips) {
    const { ln, w, style, off, up, thick, t0, t1, amber } = q, rim = kit.ground ? kit.r - 0.03 : 1e9, out = (s, o) => { const c = ln.at(s, off + o); return Math.hypot(c.x, c.z) > rim; }; let a = Math.round(q.from * ln.m), b = Math.round(q.to * ln.m), last = null; const u = ln.L / ln.m;
    while (a < b && out(a * u, -w / 2) && out(a * u, w / 2)) a++; while (b > a && out(b * u, -w / 2) && out(b * u, w / 2)) b--;
    const slide = (s, o, dir) => { if (!out(s, o)) { let e = 0; while (e < 9 && !out(s + dir * (e + 0.25), o) && s + dir * (e + 0.25) > 0 && s + dir * (e + 0.25) < ln.L) e += 0.25; return s + dir * e; } let e = 0; while (e < 9 && out(s - dir * e, o)) e += 0.1; return s - dir * e; }, trim = [a > q.from * ln.m + 0.5, b < q.to * ln.m - 0.5];
    for (let i = a; i <= b; i++) {
      const s = i / ln.m * ln.L, c = ln.at(s), t = lerp(t0, t1, (i - a) / Math.max(1, b - a)), y = c.y + up, h = w / 2, cutAt = (i === a && trim[0]) ? -1 : (i === b && trim[1]) ? 1 : 0, P = (o, dy) => { if (!cutAt) return [c.x + c.rx * (off + o), y + dy, c.z + c.rz * (off + o)]; const e = ln.at(slide(s, o, cutAt), off + o); return [e.x, e.y + up + dy, e.z]; }, N = [c.rx, 0, c.rz], M_ = [-c.rx, 0, -c.rz];
      const e = Math.min(0.10, w * 0.2), row = [push(P(-h, -thick), M_, -h, s, R.edge, w, t, amber), push(P(-h, 0), M_, -h, s, R.edge, w, t, amber), push(P(-h, 0), [0, 1, 0], -h, s, style, w, t, amber), push(P(h, 0), [0, 1, 0], h, s, style, w, t, amber), push(P(h, 0), N, h, s, R.edge, w, t, amber), push(P(h, -thick), N, h, s, R.edge, w, t, amber)];
      if (style === R.kerb) for (const k of [0, 1, 4, 5]) v[row[k] * 12 + 8] = R.kerb;
      if (last) for (const k of [0, 2, 4]) ix.push(last[k], last[k + 1], row[k + 1], last[k], row[k + 1], row[k]);
      if (i === a || i === b) { const o = i === a ? -1 : 1, n = [c.tx * o, 0, c.tz * o], g = [push(P(-h, -thick), n, -h, s, R.edge, w, t, amber), push(P(h, -thick), n, h, s, R.edge, w, t, amber), push(P(h, 0), n, h, s, R.edge, w, t, amber), push(P(-h, 0), n, -h, s, R.edge, w, t, amber)]; ix.push(g[0], g[1], g[2], g[0], g[2], g[3]); }
      last = row;
    }
  }
  for (const q of kit.wires ?? []) {
    let last = null, s = q.phase; q.p.forEach((p, i) => { const a = q.p[Math.max(0, i - 1)], b = q.p[Math.min(q.p.length - 1, i + 1)], T = norm(sub(b, a)), S = norm(cross(T, [0, 1, 0])), U = cross(S, T); if (i) s += Math.hypot(...sub(p, q.p[i - 1])); const t = lerp(q.t0, q.t1, i / (q.p.length - 1)), row = []; for (let k = 0; k < 6; k++) { const c = Math.cos(k / 6 * TAU), e = Math.sin(k / 6 * TAU), n = add(mul(S, c), mul(U, e)); row.push(push(add(p, mul(n, q.w / 2)), n, 0, s, R.wire, q.w, t, q.live)); } if (last) for (let k = 0; k < 6; k++) { const j = (k + 1) % 6; ix.push(last[k], last[j], row[j], last[k], row[j], row[k]); } last = row; });
  }
  return { vertices: new Float32Array(v), indices: new Uint32Array(ix) };
}

/* ---- shaders ---- */
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
`;
const INST = `layout(location=0) in vec3 aV; layout(location=1) in vec3 aN; layout(location=2) in vec3 iPos; layout(location=3) in vec3 iSize; layout(location=4) in vec4 iQuat; layout(location=5) in vec4 iCol; layout(location=6) in vec4 iBld; uniform mat4 uVP; uniform float uClock;
vec3 rot(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float grow() { return clamp((uClock - iBld.x) / max(iBld.y, .001), 0., 1.); }
vec3 place(float k) {
  float b = k - 1., e = 1. + 2.1 * b * b * b + 1.1 * b * b; vec3 v = aV * iSize;
  if (iBld.z == 0.) { v = rot(iQuat, v) + iPos; float w = min(1., k * 2.6); return vec3(mix(iPos.xz, v.xz, w * (2. - w)), mix(iBld.w, v.y, e)).xzy; }
  float d = 1. - k; return rot(iQuat, v) + iPos + vec3(0., iBld.z * d * d * d, 0.);
}`;
const LIGHT = `
uniform vec3 uCam, uSun, uSunCol, uSky, uBounce, uShine; uniform sampler2DShadow uShade; uniform sampler2D uRaw, uOpen, uNoise; uniform mat4 uShadow; uniform vec4 uSoft; uniform vec4 uOpenK; uniform float uTime, uClock, uExpo, uSpot, uHue;
const float PI = 3.14159265;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 disc(int i, int n, float a) { float r = sqrt((float(i) + .5) / float(n)), t = a + float(i) * 2.399963; return vec2(cos(t), sin(t)) * r; }
float sunlight(vec3 p, vec3 n) {
  vec4 q4 = uShadow * vec4(p + n * uSoft.w, 1.); vec3 q = q4.xyz / q4.w * .5 + .5; if (abs(q.x - .5) > .499 || abs(q.y - .5) > .499) return 1.;
  float a = ign(gl_FragCoord.xy) * 6.2832, z = q.z - .0004, sum = 0., hit = 0.;
  for (int i = 0; i < 10; i++) { float d = texture(uRaw, q.xy + disc(i, 10, a) * uSoft.x * 14.).r; if (d < z) { sum += d; hit += 1.; } }
  if (hit < .5) return 1.;
  float w = clamp((z - sum / hit) * uSoft.y, uSoft.x * 1.2, uSoft.z), s = 0.;
  for (int i = 0; i < TAPS; i++) s += texture(uShade, vec3(q.xy + disc(i, TAPS, a) * w, z));
  return s / float(TAPS);
}
float open(vec3 p, vec3 n) { float g = texture(uOpen, (p.xz + n.xz * 1.1) * uOpenK.x + .5).r; g = mix(g, 1., smoothstep(uOpenK.z, uOpenK.w, p.y) * step(.0, uOpenK.w)); return mix(1., pow(g, 1.25), uOpenK.y); }
vec3 lit(vec3 alb, vec3 N, vec3 p, float sh, float op) { float lamp = 1.; if (uSpot > 0.) { vec3 d = uSun * uSpot - p; float l = length(d); lamp = (uSpot * uSpot) / (l * l) * smoothstep(.52, .93, dot(d / l, uSun)); } return alb * (uSunCol * max(dot(N, uSun), 0.) * sh * lamp + mix(uBounce, uSky, N.y * .5 + .5) * op); }
vec3 film(vec3 c) { c *= uExpo; float l = dot(c, vec3(.2126, .7152, .0722)) + 1e-5, f = (l * (2.51 * l + .03)) / (l * (2.43 * l + .59) + .14); vec3 k = c * (f / l); k = mix(k, vec3(f), clamp((max(k.r, max(k.g, k.b)) - 1.) * .9, 0., .6)); c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); c = clamp(mix(c, k, uHue), 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
float spec(vec3 N, vec3 V, float g) { vec3 H = normalize(uSun + V); return pow(max(dot(N, H), 0.), g); }
`;
const S = {
  partD: [`${HEAD}${INST} void main() { float k = grow(); gl_Position = k <= 0. || iBld.w < -90. ? vec4(3., 3., 3., 1.) : uVP * vec4(place(k), 1.); }`, `${HEAD}void main() {}`],
  part: [`${HEAD}${INST}
out vec3 vP, vN, vL, vM0; flat out vec3 vS, vC; flat out int vM; flat out float vR, vCell; out float vK;
void main() { float k = grow(); vec3 w = place(k); vK = k; vP = w; vN = rot(iQuat, aN); vM0 = aN; vL = aV * iSize; vS = iSize; vC = pow(iCol.rgb, vec3(2.2)); vM = int(iCol.a * 255. + .5); vCell = iBld.w; vR = fract(sin(dot(iPos.xz + iSize.xz, vec2(12.9898, 78.233))) * 43758.5453); gl_Position = k <= 0. ? vec4(3., 3., 3., 1.) : uVP * vec4(w, 1.); }`,
  `${HEAD}${LIGHT}
in vec3 vP, vN, vL, vM0; flat in vec3 vS, vC; flat in int vM; flat in float vR, vCell; in float vK; uniform float uBoxy, uNight; uniform sampler2D uSheet; out vec4 o;
void main() {
  if (vK < .35 && ign(gl_FragCoord.xy) > vK * 2.86) discard;
  vec3 N = normalize(vN), V = normalize(uCam - vP), alb = vC, l0 = abs(vM0), em = vec3(0.); float gloss = 0., pw = 40., op = open(vP, N), f0 = .04, bev = 0.;
  if (uBoxy > .5) {                                             // every solid has a softened edge that catches the light
    vec3 d = vS * .5 - abs(vL), sg = sign(vL); float r = clamp(min(vS.x, min(vS.y, vS.z)) * .16, .015, .16); vec3 t = (1. - smoothstep(vec3(0.), vec3(r), d)) * (1. - l0); bev = max(t.x, max(t.y, t.z));
    vec3 n0 = vM0 + sg * t * .85, tx = normalize(dFdx(vP)); mat3 B; { vec3 X = dFdx(vP), Y = dFdy(vP), a = dFdx(vL), b = dFdy(vL); } vec3 ax = l0.x > .5 ? vec3(0.) : vec3(1., 0., 0.);
    vec3 e = vP - uCam; vec3 gx = dFdx(vL), gy = dFdy(vL), px = dFdx(vP), py = dFdy(vP);                      // carry the bend from the solid's own axes into the world
    vec3 loc = sg * t * .85; float det = dot(cross(gx, gy), vM0); if (abs(det) > 1e-12) { vec3 r1 = cross(gy, vM0) / det, r2 = cross(vM0, gx) / det; N = normalize(N + px * dot(r1, loc) + py * dot(r2, loc)); }
  }
  vec2 face = l0.x > l0.y && l0.x > l0.z ? vL.zy : l0.y > l0.z ? vL.xz : vL.xy, wide = l0.x > l0.y && l0.x > l0.z ? vS.zy : l0.y > l0.z ? vS.xz : vS.xy; float side = step(abs(vM0.y), .5);
  if (vM == 0) alb *= .95 + .08 * texture(uNoise, vP.xz / 9. + vP.y / 7.).r;
  else if (vM == 1) alb *= .78 + .40 * texture(uNoise, vec2(vL.y / 3.2 + vR, (vL.x + vL.z) / .7)).r;
  else if (vM == 2) { gloss = .55; pw = 70.; f0 = .30; }
  else if (vM == 3 && side > .5) {                              // windows, one row for each floor
    vec2 u = face + wide * .5, c = vec2(wide.x / max(floor(wide.x / .92 + .5), 1.), .98), q = fract(u / c), id = floor(u / c); float w = fwidth(u.x) * 1.4, wy = fwidth(u.y) * 1.4, on = step(.28, u.y) * step(u.y, wide.y - .30);
    float m = smoothstep(.26 - w, .26 + w, q.x) * (1. - smoothstep(.74 - w, .74 + w, q.x)) * smoothstep(.34 - wy, .34 + wy, q.y) * (1. - smoothstep(.80 - wy, .80 + wy, q.y)) * on;
    alb = mix(alb, vec3(.075, .115, .125), m * .86); gloss = m * .5; pw = 90.; em = vec3(1.0, .56, .18) * m * step(.45, h1(id + vR * 71.)) * uNight * 1.8;
  } else if (vM == 4) em = alb * (1.4 + 2.2 * uNight);
  else if (vM == 5) { float n = texture(uNoise, vL.xz * .8 + vR).a * .5 + texture(uNoise, vL.xy * 1.7 + vR).a * .5; alb *= .62 + .80 * n; N = normalize(N + (texture(uNoise, vL.zy * 1.9 + vR).gbr - .5) * 1.1); op *= mix(.50, 1.1, smoothstep(-.5, .5, vL.y / vS.y)); em = alb * uSunCol * pow(max(dot(-V, uSun), 0.), 3.) * .25; }
  else if (vM == 6) { vec2 p = vP.xz; N = normalize(vec3((texture(uNoise, p / 9. + uTime * .012).gb - .5) * .16 + (texture(uNoise, p.yx / 3.1 - uTime * .02).gb - .5) * .10, 1.).xzy); gloss = 1.6; pw = 160.; f0 = .12; }
  else if (vM == 7) { float r = abs(fract((abs(vN.x) > abs(vN.z) ? vL.z : vL.x) / .42) - .5); alb *= .86 + .22 * smoothstep(.1, .4, r); gloss = .25; }
  else if (vM == 9) { float r = abs(fract(face.x / .52) - .5), n = texture(uNoise, vP.xz / 13. + vR).r; alb *= (.90 + .16 * smoothstep(.12, .38, r)) * (.86 + .28 * n); }
  else if (vM == 10) { vec2 q = abs(fract(face / vec2(.62, .40)) - .5); alb = mix(alb, vec3(.55, .60, .58), max(smoothstep(.44, .48, q.x), smoothstep(.42, .47, q.y)) * .6); gloss = 1.3; pw = 30.; f0 = .12; }
  else if (vM == 11) alb *= .97 + .05 * texture(uNoise, vL.xz / 3.).a;
  else if (vM == 12) { alb *= .86 + .24 * texture(uNoise, vL.xz / 2.3 + vL.y).a; gloss = .28; pw = 18.; }
  else if (vM == 13) { gloss = 2.4; pw = 260.; f0 = .16; }
  else if (vM == 14) { if (vM0.y > .5) { vec2 q = vec2(vL.x / vS.x + .5, .5 - vL.z / vS.z); vec4 t = texture(uSheet, (q + vec2(mod(vCell, 4.), 1. - floor(vCell / 4.))) / vec2(4., 2.)); alb = lin(t.rgb); } gloss = .10; pw = 30.; }
  else if (vM == 16) { float n = texture(uNoise, vec2(vL.x / 41. + floor(vL.z / 8.3) * .37, vL.z / 2.4)).r * .55 + texture(uNoise, vec2(vL.x / 9. + floor(vL.z / 8.3) * .71, vL.z / .55)).r * .45, j = abs(fract(vL.z / 8.3) - .5); alb *= (.52 + .92 * n) * (.90 + .16 * h1(vec2(floor(vL.z / 8.3), 2.))) * (1. - .45 * smoothstep(.492, .498, j)); gloss = .55; pw = 46.; f0 = .06; }
  else if (vM == 17) { alb *= .86 + .22 * texture(uNoise, vP.xz / 30.).r; em = vec3(.010, .034, .039); }
  float sh = sunlight(vP, N); vec3 c = lit(alb * (1. + bev * .16), N, vP, sh, op) + em;
  float fr = f0 + (1. - f0) * pow(1. - max(dot(N, V), 0.), 5.); vec3 r = reflect(-V, N);
  c += uShine * fr * smoothstep(-.2, .9, r.y) * op * (gloss > 0. ? min(gloss, 1.) : .22) + uSunCol * spec(N, V, pw) * gloss * sh * .5;
  o = vec4(film(c), 1.);
}`],
  landD: [`${HEAD}layout(location=0) in vec3 aP; layout(location=2) in vec2 aK; uniform mat4 uVP; uniform float uClock, uStack; uniform vec2 uLv; void main() { float k = clamp((uClock - .1 - (aK.x - uLv.x) * uStack) / .55, 0., 1.), d = 1. - k; gl_Position = aK.y > 1.5 || (k <= 0. && aK.x > uLv.x + .5) ? vec4(3., 3., 3., 1.) : uVP * vec4(aP + vec3(0., 16. * d * d * d * step(.5, aK.x - uLv.x), 0.), 1.); }`, `${HEAD}void main() {}`],
  land: [`${HEAD}layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aK; uniform mat4 uVP; uniform float uClock, uStack; uniform vec2 uLv; out vec3 vP, vN; out vec2 vK; out float vA; void main() { float k = clamp((uClock - .1 - (aK.x - uLv.x) * uStack) / .55, 0., 1.), d = 1. - k; vP = aP; vN = aN; vK = aK; vA = aK.x > uLv.x + .5 ? k : 1.; vec3 p = aP + vec3(0., 16. * d * d * d * step(.5, aK.x - uLv.x), 0.);
    if (aK.y > 1.5) { float w = 1. - clamp((uClock - .3 - (uLv.y - uLv.x) * uStack) / 1.1, 0., 1.); w *= w; p = aP - vec3(0., w * 2.4, 0.); vA = 1. - step(.998, w); } gl_Position = vA <= 0. ? vec4(3., 3., 3., 1.) : uVP * vec4(p, 1.); }`,
  `${HEAD}${LIGHT}
in vec3 vP, vN; in vec2 vK; in float vA; uniform vec2 uLv; uniform vec3 uLow, uHigh, uSea; uniform float uStep; out vec4 o;
void main() {
  if (vA < .4 && ign(gl_FragCoord.xy) > vA * 2.5) discard;
  vec3 N = normalize(vN), V = normalize(uCam - vP), alb; float t = clamp((vK.x - uLv.x) / max(uLv.y - uLv.x, 1.), 0., 1.), gl = 0., op = open(vP, N);
  if (vK.y > 1.5) {                                             // resin for water
    alb = uSea; vec2 p = vP.xz; if (vK.y < 2.5) { N = normalize(vec3((texture(uNoise, p / 15. + uTime * .010).gb - .5) * .20 + (texture(uNoise, p.yx / 4.3 - uTime * .016).gb - .5) * .12, 1.).xzy); alb *= .82 + .5 * texture(uNoise, p / 34.).r; } gl = 1.; op = mix(op, 1., .4);
  } else {
    alb = mix(uLow, uHigh, t) * (.93 + .12 * h1(vec2(vK.x, 3.1)));
    float grain = texture(uNoise, vec2(vP.x / 52. + vK.x * .37, vP.z / 3.4)).r * .6 + texture(uNoise, vec2(vP.x / 17. + vK.x * .7, vP.z / .9)).r * .4;
    if (vK.y < .5) alb *= .90 + .20 * grain; else { float f = fract(vP.y / uStep + .001); alb *= mix(vec3(.74, .62, .47), vec3(.90, .80, .66), step(.5, fract(f * 1.5 + .2))) * (.80 + .3 * texture(uNoise, vec2((vP.x + vP.z) / 7., vP.y * 2.)).r) * (1. - .55 * smoothstep(.86, .98, f)); }
  }
  float sh = sunlight(vP, N); vec3 c = lit(alb, N, vP, sh, op); float fr = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.); vec3 r = reflect(-V, N);
  c += uShine * fr * smoothstep(-.1, .8, r.y) * op * mix(.18, 1.1, gl) + uSunCol * spec(N, V, 220.) * gl * sh * 1.4;
  o = vec4(film(c), 1.);
}`],
  stripD: [`${HEAD}layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aK; layout(location=3) in vec2 aT; uniform mat4 uVP; uniform float uClock; void main() { float k = clamp((uClock - aT.x) / .22, 0., 1.); gl_Position = k <= 0. ? vec4(3., 3., 3., 1.) : uVP * vec4(aP, 1.); }`, `${HEAD}void main() {}`],
  strip: [`${HEAD}layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aK; layout(location=3) in vec2 aT; uniform mat4 uVP; uniform float uClock, uTime; out vec3 vP, vN; out vec2 vU; flat out float vS; flat out float vW; out float vA, vH;
void main() { vP = aP; vN = aN; vU = aK.xy; vS = aK.z; vW = aK.w; vA = (uClock - aT.x) / .22; vH = aT.y; if (aK.z > 6.5 && aK.z < 7.5) { float f = fract(aK.y / 30. - uTime * .36), p = smoothstep(.80, .97, f) * step(f, .985) * aT.y; vP += aN * p * .20; } gl_Position = uVP * vec4(vP, 1.); }`,
  `${HEAD}${LIGHT}
in vec3 vP, vN; in vec2 vU; flat in float vS; flat in float vW; in float vA, vH; uniform vec3 uAmber; uniform float uNight; out vec4 o;
float ln(float x, float w) { float f = fwidth(x) * .8 + .001; return 1. - smoothstep(w - f, w + f, abs(x)); }
void main() {
  if (vA <= 0.) discard;
  vec3 N = normalize(vN), V = normalize(uCam - vP), alb = lin(vec3(.955, .925, .86)), em = vec3(0.); int s = int(vS + .5); float gl = 0., op = open(vP, N), u = vU.x, v = vU.y;
  if (s == 0) { alb = lin(vec3(.215, .295, .315)) * (.86 + .3 * texture(uNoise, vP.xz / 5.).a); float h = vW * .5, m = ln(abs(u) - h + .30, .055); if (vW > 4.4) { m = max(m, ln(abs(u) - .42, .05)); m = max(m, ln(abs(u) - h * .53, .055) * step(.45, fract(v / 2.6))); } else m = max(m, ln(u, .05) * step(.42, fract(v / 2.2))); alb = mix(alb, lin(vec3(.99, .95, .86)), m); }
  else if (s == 1) { alb = lin(vec3(.70, .62, .50)) * (.92 + .16 * texture(uNoise, vP.xz / 5.).a); alb = mix(alb, lin(vec3(.97, .93, .85)), ln(u, .05) * step(.4, fract(v / 2.))); }
  else if (s == 2) { alb = lin(vec3(.60, .54, .45)); float t = abs(abs(u) - vW * .25); alb = mix(alb, lin(vec3(.80, .74, .62)), step(.55, fract(v / .8)) * step(abs(t), .62)); alb = mix(alb, lin(vec3(.20, .25, .27)), ln(abs(t) - .30, .07)); }
  else if (s == 3 || s == 8) { float w = vW * .5; alb = lin(vec3(.12, .36, .40)); N = normalize(vec3((texture(uNoise, vec2(u, v - uTime * .9) / 5.).gb - .5) * .22, 1.).xzy); gl = 1.; if (s == 8) { float e = smoothstep(w * .62, w * .66, abs(u)); alb = mix(alb, lin(vec3(.95, .91, .83)), e); gl *= 1. - e; N = mix(N, vec3(0., 1., 0.), e); } }
  else if (s == 4) { alb = uAmber; em = uAmber * .10; }
  else if (s == 6) { if (fract(v / 2.4) > .55) discard; alb = lin(vec3(.62, .50, .36)); }
  else if (s == 7) { alb = lin(vec3(.13, .20, .22)); float f = fract(v / 30. - uTime * .36), p = smoothstep(.74, .96, f) * step(f, .985); em = vec3(2.3, .74, .06) * p * vH * 1.9; }
  if (vH > .5 && s == 5) alb = mix(alb, uAmber, .9);
  if (vA < 1. && s != 7) em += uAmber * (1. - vA) * 1.6;
  float sh = sunlight(vP, N); vec3 c = lit(alb, N, vP, sh, op) + em; float fr = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.); c += uShine * fr * op * mix(.16, 1.1, gl) + uSunCol * spec(N, V, 160.) * gl * sh * 1.2;
  o = vec4(film(c), 1.);
}`],
  /* the table: nothing but shade, so the page shows through */
  floor: [`${HEAD}uniform mat4 uVP; uniform vec2 uFloor; out vec3 vP; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vP = vec3(q.x * uFloor.x, uFloor.y, q.y * uFloor.x); gl_Position = uVP * vec4(vP, 1.); }`,
  `${HEAD}${LIGHT} in vec3 vP; uniform vec3 uShadeCol; uniform float uShadeK, uFloorOpen; out vec4 o; void main() { vec3 N = vec3(0., 1., 0.); float sh = sunlight(vP, N), op = open(vP, N), far = smoothstep(uFloorOpen * 1.0, uFloorOpen * 2.3, length(vP.xz)); float a = 1. - (.40 + .60 * mix(sh, 1., far * .0)) * mix(op, 1., far); a = clamp(a, 0., 1.) * uShadeK * (1. - smoothstep(uFloorOpen * 1.18, uFloorOpen * 1.62, length(vP.xz))); o = vec4(uShadeCol * a, a); }`],
  /* how much sky each spot of ground sees: many weak suns, added up */
  openLand: [`${HEAD}layout(location=0) in vec3 aP; uniform mat4 uTop; uniform mat4 uShadow; out vec3 vQ; void main() { gl_Position = uTop * vec4(aP, 1.); vec4 q = uShadow * vec4(aP + vec3(0., .12, 0.), 1.); vQ = q.xyz * .5 + .5; }`, `${HEAD}uniform sampler2DShadow uShade; uniform float uW; in vec3 vQ; out vec4 o; void main() { vec2 t = vec2(1. / 1024.); float s = 0.; for (int i = 0; i < 4; i++) s += texture(uShade, vec3(vQ.xy + (vec2(i & 1, i >> 1) - .5) * t * 2., vQ.z - .0012)); o = vec4(s * .25 * uW); }`],
  quad: [`${HEAD}out vec2 vT; void main() { vec2 q = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vT = q * .5 + .5; gl_Position = vec4(q, 0., 1.); }`, `${HEAD}uniform sampler2D uTex; uniform vec2 uStep; in vec2 vT; out vec4 o; void main() { vec4 c = texture(uTex, vT) * .2270; c += (texture(uTex, vT + uStep * 1.3846) + texture(uTex, vT - uStep * 1.3846)) * .3162; c += (texture(uTex, vT + uStep * 3.2308) + texture(uTex, vT - uStep * 3.2308)) * .0703; o = c; }`],
  shade: [null, `${HEAD}
uniform sampler2D uDepth; uniform vec2 uClip; uniform vec4 uProj; uniform float uReach; in vec2 vT; out vec4 o;
float far(vec2 t) { float z = textureLod(uDepth, t, 0.).r; return uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x)); }
vec3 at(vec2 t) { float d = far(t); return vec3(((t * 2. - 1.) + uProj.zw) * uProj.xy * d, -d); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  vec3 P = at(vT); vec2 px = 1. / vec2(textureSize(uDepth, 0)); if (-P.z > uClip.y * .97) { o = vec4(1.); return; }
  vec3 dx = at(vT + vec2(px.x, 0.)) - P, dx2 = P - at(vT - vec2(px.x, 0.)), dy = at(vT + vec2(0., px.y)) - P, dy2 = P - at(vT - vec2(0., px.y)), N = normalize(cross(abs(dx.z) < abs(dx2.z) ? dx : dx2, abs(dy.z) < abs(dy2.z) ? dy : dy2));
  float a = ign(gl_FragCoord.xy) * 6.2832, sum = 0.;
  for (int i = 0; i < 16; i++) { float r = (float(i) + .6) / 16., w = a + float(i) * 2.39996; vec2 q = vT + vec2(cos(w), sin(w)) * r * uReach / (-P.z * uProj.xy * 2.); vec3 v = at(q) - P; float l = length(v); sum += max(dot(v, N) / l - .10, 0.) * (1. - smoothstep(uReach * .7, uReach * 1.6, l)); }
  o = vec4(clamp(1. - sum / 16. * 2.4, 0., 1.));
}`],
  finish: [null, `${HEAD}
uniform sampler2D uTex, uSoftTex, uShadeTex, uDepth, uGlowTex; uniform vec2 uClip; uniform vec4 uLens; uniform float uGlowK, uAlpha; in vec2 vT; out vec4 o;
float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec4 c = texture(uTex, vT); vec2 px = 1. / vec2(textureSize(uTex, 0)); vec4 nb = (texture(uTex, vT + vec2(px.x, 0.)) + texture(uTex, vT - vec2(px.x, 0.)) + texture(uTex, vT + vec2(0., px.y)) + texture(uTex, vT - vec2(0., px.y))) * .25;
  c = clamp(c + (c - nb) * .30, 0., 1.);
  float z = texture(uDepth, vT).r, d = uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x)), s = mix(.42, 1., texture(uShadeTex, vT).r); c.rgb *= s; c.a = 1. - (1. - c.a) * s;
  float blur = clamp(smoothstep(uLens.y, uLens.y * 3.4, abs(d - uLens.x)) * uLens.z, 0., 1.) * step(z, .99999); c = mix(c, texture(uSoftTex, vT), blur);
  c.rgb += texture(uGlowTex, vT).rgb * uGlowK * .9;
  float l = dot(c.rgb, vec3(.3, .6, .1)); c.rgb = mix(c.rgb, c.rgb * vec3(.90, 1.01, 1.05), .8 * (1. - smoothstep(.0, .5, l)));
  c.rgb += (h1(gl_FragCoord.xy + uLens.w * 61.) - .5) * .016 * c.a; o = vec4(clamp(c.rgb, 0., 1.), clamp(max(c.a, max(c.r, max(c.g, c.b))), 0., 1.)) * uAlpha;
}`],
  glow: [null, `${HEAD}uniform sampler2D uTex; uniform vec2 uStep; in vec2 vT; out vec4 o; void main() { vec4 c = vec4(0.); for (int i = 0; i < 4; i++) c += texture(uTex, vT + (vec2(i & 1, i >> 1) - .5) * uStep * 2.) * .25; float m = max(c.r, max(c.g, c.b)), w = c.r - c.b; o = vec4(c.rgb * smoothstep(.90, 1., m) * smoothstep(.55, .80, w), 1.); }`],
};
for (const k of ['shade', 'finish', 'glow']) S[k][0] = S.quad[0];

const TOP = 1024;
export class Maquette {
  constructor(canvas, { dpr = 1, samples = 4, shadow = 2048, taps = 16, any = false, keep = false } = {}) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, depth: false, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !any, preserveDrawingBuffer: keep });
    if (!gl) throw new Error('WebGL2 is not available');
    Object.assign(this, { gl, canvas, q: { dpr, samples, shadow }, prog: {}, models: new Map() });
    for (const k in S) this.prog[k] = program(gl, S[k][0].replace(/\bTAPS\b/g, String(taps)), S[k][1].replace(/\bTAPS\b/g, String(taps)), k);
    this.empty = gl.createVertexArray(); this.noise = this.grain(); this.solids = solids(); this.mesh = {};
    for (const k in this.solids) this.mesh[k] = { v: buffer(gl, new Float32Array(this.solids[k].v)), ix: new Uint16Array(this.solids[k].ix) };
    this.sun = shadowTarget(gl, shadow); this.weak = shadowTarget(gl, 1024);
    this.plain = gl.createSampler(); for (const [p, v] of [[gl.TEXTURE_COMPARE_MODE, gl.NONE], [gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.samplerParameteri(this.plain, p, v);
    this.sheet = texture(gl, 1, 1, { data: new Uint8Array([255, 255, 255, 0]) });
    this.look = { sun: norm([-0.62, 0.74, 0.30]), sunCol: [3.5, 2.86, 2.06], sky: [0.70, 0.76, 0.80], bounce: [0.50, 0.40, 0.28], shine: [0.95, 0.90, 0.80], expo: 0.50, low: '#b58a62', high: '#e2c8a2', sea: '#0f434c', shadeCol: [0.16, 0.10, 0.045], shadeK: 0.72, amber: '#dd8420', night: 0, reach: 3.2, glow: 0.8, dof: 0.9, spot: 0 };
    this.resize();
  }
  grain() {
    const n = 256, d = new Uint8Array(n * n * 4), h = new Float32Array(n * n), s = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    const tile = (x, y, f, seed) => { const u = x / n * f, v = y / n * f, xi = Math.floor(u), yi = Math.floor(v), p = s(u - xi), q = s(v - yi), g = (i, j) => noise(((xi + i) % f) + seed, ((yi + j) % f) + seed * 1.7); return (g(0, 0) * (1 - p) + g(1, 0) * p) * (1 - q) + (g(0, 1) * (1 - p) + g(1, 1) * p) * q; };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = tile(x, y, 5, 3) * 0.5 + tile(x, y, 11, 17) * 0.27 + tile(x, y, 23, 41) * 0.14 + tile(x, y, 47, 7) * 0.09;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const at = (i, j) => h[((y + j + n) % n) * n + ((x + i + n) % n)], o = (y * n + x) * 4; d[o] = clamp((h[y * n + x] - 0.2) / 0.6) * 255; d[o + 1] = clamp(0.5 - (at(1, 0) - at(-1, 0)) * 9) * 255; d[o + 2] = clamp(0.5 - (at(0, 1) - at(0, -1)) * 9) * 255; d[o + 3] = (tile(x, y, 64, 5) * 0.6 + tile(x, y, 128, 29) * 0.4) * 255; }
    return texture(this.gl, n, n, { data: d, wrap: this.gl.REPEAT, mips: true });
  }
  resize(w = this.canvas.clientWidth, h = this.canvas.clientHeight) {
    const gl = this.gl, W = Math.max(2, Math.round(w * this.q.dpr)), H = Math.max(2, Math.round(h * this.q.dpr)); if (this.w === W && this.h === H) return;
    this.w = this.canvas.width = W; this.h = this.canvas.height = H; for (const t of [this.scene, this.half, this.half2, this.sh1, this.sh2, this.g1, this.g2]) t && t.free();
    const T = (k) => target(gl, Math.ceil(W / k), Math.ceil(H / k)); this.scene = sceneTarget(gl, W, H, this.q.samples); this.half = T(2); this.half2 = T(2); this.sh1 = T(1.5); this.sh2 = T(1.5); this.g1 = T(5); this.g2 = T(5);
  }

  /** The picture sheet for papers. */
  papers(canvas) { const gl = this.gl; gl.deleteTexture(this.sheet); const t = this.sheet = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8); }

  /** Turns a kit into something that can be drawn. */
  add(name, kit) {
    const gl = this.gl, m = { kit, parts: [], open: null, sky: 0, clockEnd: kit.clock };
    if (kit.ground) {
      const p = plates(kit); m.level = p; kit.top = p.top;
      m.land = { n: p.indices.length, lv: [p.lo, p.hi], vao: vao(gl, [{ buf: buffer(gl, p.vertices), stride: 32, attrs: [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.FLOAT, false, 12], [2, 2, gl.FLOAT, false, 24]] }], p.indices) };
      for (const q of kit.piers ?? []) for (let s = q.from * q.ln.L + 2; s < q.to * q.ln.L; s += 4.2) { const c = q.ln.at(s), g = p.top(c.x, c.z), t = lerp(q.t0, q.t1, (s / q.ln.L - q.from) / (q.to - q.from)); if (c.y - g < 1.7) continue; const H = c.y - 0.6 - g; kit.put('box', [c.x, g + H / 2, c.z], [q.w * 0.34, H, 0.7], qYaw(c.yaw), '#f4ead6', 0, t - 0.25, 0.4, 0, g); kit.put('box', [c.x, c.y - 0.85, c.z], [q.w * 0.86, 0.5, 0.9], qYaw(c.yaw), '#f4ead6', 0, t - 0.1, 0.3, 0, c.y - 1.1); }
    }
    kit.after?.(kit);
    const s = strips(kit); m.strip = s.indices.length ? { n: s.indices.length, vao: vao(gl, [{ buf: buffer(gl, s.vertices), stride: 48, attrs: [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.FLOAT, false, 12], [2, 4, gl.FLOAT, false, 24], [3, 2, gl.FLOAT, false, 40]] }], s.indices) } : null;
    const shaped = (k, list, dyn) => { const buf = buffer(gl, this.pack(list)); return { k, count: list.length, n: this.mesh[k].ix.length, buf, vao: this.instances(k, buf) }; };
    for (const k in kit.parts) if (kit.parts[k].length) m.parts.push(shaped(k, kit.parts[k]));
    if (kit.movers.length) { m.moving = shaped('box', Array.from({ length: kit.movers.reduce((n, v) => n + (v.kind === 'train' ? v.cars * 2 : 2), 0) }, () => new Array(18).fill(0))); }
    this.models.set(name, m); return m;
  }
  pack(list) { const d = new ArrayBuffer(list.length * 60), f = new Float32Array(d), u = new Uint8Array(d); list.forEach((p, i) => { const o = i * 15; for (let k = 0; k < 10; k++) f[o + k] = p[k]; for (let k = 0; k < 4; k++) u[o * 4 + 40 + k] = p[10 + k]; for (let k = 0; k < 4; k++) f[o + 11 + k] = p[14 + k]; }); return u; }
  instances(k, buf) { const gl = this.gl, m = this.mesh[k]; return vao(gl, [{ buf: m.v, stride: 24, attrs: [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.FLOAT, false, 12]] }, { buf, stride: 60, divisor: 1, attrs: [[2, 3, gl.FLOAT, false, 0], [3, 3, gl.FLOAT, false, 12], [4, 4, gl.FLOAT, false, 24], [5, 4, gl.UNSIGNED_BYTE, true, 40], [6, 4, gl.FLOAT, false, 44]] }], m.ix); }
  /** The vehicles where they are now. */
  drive(kit, time) {
    const o = []; let Z = 1; const put = (c, dx, dy, dz, w, h, l, q, col, mat, at) => { dx *= Z; dy *= Z; dz *= Z; w *= Z; h *= Z; l *= Z; o.push([c.x + c.rx * dx + c.tx * dz, c.y + dy + h / 2, c.z + c.rz * dx + c.tz * dz, w, h, l, ...q, ...rgb(col), mat, at, 0.4, 5, 0]); };
    for (const v of kit.movers) { Z = v.small ?? 1;
      const span = v.ln.L * (v.to - v.from), s = v.from * v.ln.L + mod(v.d + v.v * time, span), c = v.ln.at(s, v.off), dir = Math.sign(v.v), q = qMul(qYaw(c.yaw + (dir < 0 ? Math.PI : 0)), [Math.sin(-Math.atan(c.slope * dir) / 2), 0, 0, Math.cos(-Math.atan(c.slope * dir) / 2)]), e = v.ln.closed ? 1 : Math.min(1, Math.min(s - v.from * v.ln.L, v.to * v.ln.L - s) / 1.5), k = Math.max(0.01, e * (kit.ground ? clamp((kit.r - 0.6 - Math.hypot(c.x, c.z)) / 1.6) : 1)); if (dir < 0) { c.tx = -c.tx; c.tz = -c.tz; c.rx = -c.rx; c.rz = -c.rz; }
      if (v.kind === 'train') { for (let i = 0; i < v.cars; i++) { const at = s - dir * i * 4.5, d = v.ln.at(at, v.off); if (at < 0 || at > v.ln.L || Math.hypot(d.x, d.z) > kit.r - 2.4) continue; put(d, 0, 0.25, 0, 1.25, 1.35, 4.2, qYaw(d.yaw), i ? '#f6ecd8' : '#24505a', M.windows, v.after); put(d, 0, 1.6, 0, 1.05, 0.14, 4.0, qYaw(d.yaw), '#e8a13a', 0, v.after); } continue; }
      if (v.kind === 'car') { put(c, 0, 0.12, 0, 0.78 * k, 0.36 * k, 1.66 * k, q, v.col, 2, v.after); put(c, 0, 0.44, -0.06, 0.66 * k, 0.30 * k, 0.92 * k, q, '#22363b', M.glass, v.after); }
      else if (v.kind === 'van') { put(c, 0, 0.14, 0, 0.92 * k, 0.98 * k, 2.3 * k, q, v.col, 2, v.after); put(c, 0, 0.62, 0.88, 0.94 * k, 0.40 * k, 0.60 * k, q, '#22363b', M.glass, v.after); }
      else { put(c, 0, 0.14, 1.30, 0.94 * k, 1.06 * k, 0.92 * k, q, v.col === '#fbf3e2' ? '#c9583a' : v.col, 2, v.after); put(c, 0, 0.24, -0.45, 1.0 * k, 1.34 * k, 2.5 * k, q, '#fbf3e2', 0, v.after); }
    }
    return o;
  }
  solid(p, m, u, shadow) {
    const gl = this.gl, P = this.prog; if (m.land) { const L = this.look; P[shadow ? 'landD' : 'land'].use({ ...u, uLv: m.land.lv, uStack: m.kit.stack ?? 0.07, uLow: hexLin(m.kit.low ?? L.low), uHigh: hexLin(m.kit.high ?? L.high), uSea: hexLin(m.kit.sea ?? L.sea), uStep: m.kit.step }); gl.bindVertexArray(m.land.vao); gl.drawElements(gl.TRIANGLES, m.land.n, gl.UNSIGNED_INT, 0); }
    if (m.strip) { P[shadow ? 'stripD' : 'strip'].use({ ...u, uAmber: hexLin(this.look.amber), uNight: this.look.night }); gl.bindVertexArray(m.strip.vao); gl.drawElements(gl.TRIANGLES, m.strip.n, gl.UNSIGNED_INT, 0); }
    P[shadow ? 'partD' : 'part'].use({ ...u, uNight: this.look.night, uSheet: this.sheet });
    for (const g of [...m.parts, ...(m.moving ? [m.moving] : [])]) { if (!shadow) P.part.set({ uBoxy: g.k === 'box' ? 1 : 0 }); gl.bindVertexArray(g.vao); gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0, g.count); }
  }
  /** Adds up the light of many weak suns on the ground of a finished model; a few of them per call. */
  skylight(m, n = 8, all = 64) {
    if (m.sky >= all) return; const gl = this.gl, r = (m.kit.reach ?? m.kit.r) * 1.7;
    if (!m.open) { m.open = target(gl, TOP / 2, TOP / 2); m.topD = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, m.topD); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, TOP / 2, TOP / 2); gl.bindFramebuffer(gl.FRAMEBUFFER, m.open.fbo); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, m.topD); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    m.scale = 1 / (2 * r); const top = new Float32Array([1 / r, 0, 0, 0, 0, 0, -0.005, 0, 0, 1 / r, 0, 0, 0, 0, 0, 1]);
    const ground = (P, u) => { for (const g of [m.land, m.strip]) if (g) { P.use(u); gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); } if (m.table) { P.use(u); gl.bindVertexArray(m.table.vao); gl.drawElements(gl.TRIANGLES, m.table.n, gl.UNSIGNED_SHORT, 0); } };
    if (!m.table) { const y = m.kit.floor ?? -7, q = r; m.table = { n: 6, vao: vao(gl, [{ buf: buffer(gl, new Float32Array([-q, y, -q, q, y, -q, q, y, q, -q, y, q])), stride: 12, attrs: [[0, 3, gl.FLOAT, false, 0]] }], new Uint16Array([0, 1, 2, 0, 2, 3])) }; }
    gl.enable(gl.DEPTH_TEST);
    for (let i = 0; i < n && m.sky < all; i++, m.sky++) {
      const k = (m.sky + 0.5) / all, cz = Math.sqrt(1 - k * 0.94), sz = Math.sqrt(1 - cz * cz), a = m.sky * 2.399963, d = [Math.cos(a) * sz, cz, Math.sin(a) * sz], lv = lookAt(mul(d, 300), [0, 0, 0], Math.abs(d[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]), vp = matMul(ortho(-r * 0.86, r * 0.86, -r * 0.86, r * 0.86, 50, 600), lv);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.weak.fbo); gl.viewport(0, 0, 1024, 1024); gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 6); gl.clear(gl.DEPTH_BUFFER_BIT); const mv = m.moving; m.moving = null; this.solid(null, m, { uVP: vp, uClock: 1e3 }, true); m.moving = mv; gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, m.open.fbo); gl.viewport(0, 0, TOP / 2, TOP / 2); gl.clear(gl.DEPTH_BUFFER_BIT); const u = { uTop: top, uShadow: vp, uShade: this.weak.tex, uW: 1 / all };
      gl.colorMask(false, false, false, false); gl.depthFunc(gl.LEQUAL); ground(this.prog.openLand, u); gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthFunc(gl.EQUAL); ground(this.prog.openLand, u); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND);
    }
    if (m.sky >= all) { const t = target(gl, TOP / 2, TOP / 2); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.empty); for (let i = 0; i < 2; i++) for (const [a, b, s] of [[m.open.tex, t, [1.1, 0]], [t.tex, m.open, [0, 1.1]]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, b.fbo); gl.viewport(0, 0, TOP / 2, TOP / 2); this.prog.quad.use({ uTex: a, uStep: s.map((v) => v / (TOP / 2)) }); gl.drawArrays(gl.TRIANGLES, 0, 3); } t.free(); }
  }

  /** cam: {yaw, pitch, dist, at, fov, shift: [x, y]}; clock: how far the model has put itself together, in seconds. */
  frame({ name, clock = 99, time = 0, cam, alpha = 1, dof, open: openK = 1 }) {
    const gl = this.gl, P = this.prog, L = this.look, m = this.models.get(name), kit = m.kit, r = kit.reach ?? kit.r;
    if (m.sky < 64) { this.skylight(m, this.fast ? 64 : 6); }
    if (m.moving) { gl.bindBuffer(gl.ARRAY_BUFFER, m.moving.buf); const d = this.drive(kit, time); m.moving.count = d.length; gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pack(d)); }
    const { yaw = 0.6, pitch = 0.5, dist = 260, at = [0, 0, 0], fov = 0.42, shift = [0, 0], eye: E } = cam, aspect = this.w / this.h, eye = E ?? add(at, [Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist]);
    const far = dist * 2 + r * 6, near = Math.max(1, dist * 0.12), proj = perspective(fov, aspect, near, far); proj[8] = -shift[0]; proj[9] = -shift[1]; const vp = matMul(proj, lookAt(eye, at)); this.vp = vp;
    const sun = kit.sun ?? L.sun, w = r * (kit.wideSun ?? 1.22), spot = kit.spot ?? L.spot, sv = spot ? matMul(perspective(kit.cone ?? 0.95, 1, spot * 0.3, spot * 1.5), lookAt(mul(sun, spot), kit.aim ?? [0, 0, 0], Math.abs(sun[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0])) : matMul(ortho(-w, w, -w, w, 40, 600), lookAt(mul(sun, 300), [0, 0, 0]));
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.depthFunc(gl.LESS);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sun.fbo); gl.viewport(0, 0, this.q.shadow, this.q.shadow); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 4); gl.clear(gl.DEPTH_BUFFER_BIT); this.solid(null, m, { uVP: sv, uClock: clock }, true); gl.disable(gl.POLYGON_OFFSET_FILL);
    const settled = smooth(m.clockEnd * 0.45, m.clockEnd * 0.95, clock) * (m.sky >= 64 ? 1 : 0) * openK, tx = 1 / this.q.shadow, u = { uVP: vp, uClock: clock, uTime: time, uCam: eye, uSun: sun, uSunCol: kit.sunCol ?? L.sunCol, uSky: kit.skyCol ?? L.sky, uBounce: kit.bounce ?? L.bounce, uShine: kit.shine ?? L.shine, uExpo: kit.expo ?? L.expo, uShade: this.sun.tex, uRaw: this.sun.tex, uShadow: sv, uSoft: [tx, spot ? 0.9 : 1.35 * 560 / (2 * w) * 0.055, tx * (spot ? 30 : 26), 0.10], uOpen: m.open ? m.open.tex : this.noise, uOpenK: [m.scale ?? 1, settled, kit.wallLow ?? 2, kit.wallHigh ?? 14], uNoise: this.noise, uSpot: spot ?? 0, uHue: kit.hue ?? 0.32 };
    for (const k of ['part', 'land', 'strip', 'floor']) { P[k].use({}); const l = gl.getUniformLocation(P[k].p, 'uRaw'); if (l) gl.bindSampler(gl.getUniform(P[k].p, l), this.plain); }
    // the same depth map is read twice, compared and plain; a sampler object keeps the two apart, so it must sit on one unit only
    const raw = {}; for (const k of ['part', 'land', 'strip', 'floor']) { const l = gl.getUniformLocation(P[k].p, 'uRaw'); raw[k] = l ? gl.getUniform(P[k].p, l) : -1; }
    const only = (k) => { for (const j in raw) if (raw[j] >= 0) gl.bindSampler(raw[j], null); if (raw[k] >= 0) gl.bindSampler(raw[k], this.plain); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene.fbo); gl.viewport(0, 0, this.w, this.h); const bg = kit.back ? [...kit.back, 1] : [0, 0, 0, 0]; gl.clearColor(...bg); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (m.land) { P.land.use({}); only('land'); P.land.use({ ...u, uLv: m.land.lv, uStack: kit.stack ?? 0.07, uLow: hexLin(kit.low ?? L.low), uHigh: hexLin(kit.high ?? L.high), uSea: hexLin(kit.sea ?? L.sea), uStep: kit.step }); gl.bindVertexArray(m.land.vao); gl.drawElements(gl.TRIANGLES, m.land.n, gl.UNSIGNED_INT, 0); }
    if (m.strip) { only('strip'); P.strip.use({ ...u, uAmber: hexLin(L.amber), uNight: L.night }); gl.bindVertexArray(m.strip.vao); gl.drawElements(gl.TRIANGLES, m.strip.n, gl.UNSIGNED_INT, 0); }
    only('part'); P.part.use({ ...u, uNight: kit.night ?? L.night, uSheet: this.sheet }); for (const g of [...m.parts, ...(m.moving ? [m.moving] : [])]) { P.part.set({ uBoxy: g.k === 'box' ? 1 : 0 }); gl.bindVertexArray(g.vao); gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0, g.count - (cam.bare && g !== m.moving ? kit.loose?.[g.k] ?? 0 : 0)); }
    if (!kit.back) { only('floor'); P.floor.use({ ...u, uFloor: [r * 1.7, kit.floor ?? -7], uShadeCol: L.shadeCol, uShadeK: L.shadeK, uFloorOpen: r }); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    only('none'); this.scene.resolve();
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.empty); const hv = Math.tan(fov / 2);
    const pass = (p, to, v) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fbo : null); gl.viewport(0, 0, to ? to.w : this.w, to ? to.h : this.h); p.use(v); gl.drawArrays(gl.TRIANGLES, 0, 3); }, twice = (src, a, b, k) => { pass(P.quad, b, { uTex: src, uStep: [k / a.w, 0] }); pass(P.quad, a, { uTex: b.tex, uStep: [0, k / a.h] }); };
    pass(P.shade, this.sh1, { uDepth: this.scene.depth, uClip: [near, far], uProj: [hv * aspect, hv, shift[0], shift[1]], uReach: kit.contact ?? L.reach }); twice(this.sh1.tex, this.sh1, this.sh2, 0.8);
    twice(this.scene.color, this.half, this.half2, 1.3); pass(P.glow, this.g1, { uTex: this.scene.color, uStep: [2 / this.w, 2 / this.h] }); twice(this.g1.tex, this.g1, this.g2, 1.2); twice(this.g1.tex, this.g1, this.g2, 1.2);
    pass(P.finish, null, { uTex: this.scene.color, uSoftTex: this.half.tex, uShadeTex: this.sh1.tex, uDepth: this.scene.depth, uGlowTex: this.g1.tex, uClip: [near, far], uLens: [cam.focus ?? dist, cam.deep ?? r * 0.55, dof ?? L.dof, (time * 24) % 97], uGlowK: L.glow, uAlpha: alpha });
  }
  /** Where a point of the model lands on the canvas, in CSS pixels. */
  spot(p) { const v = this.vp, c = [0, 1, 3].map((i) => v[i] * p[0] + v[i + 4] * p[1] + v[i + 8] * p[2] + v[i + 12]); return [(c[0] / c[2] * 0.5 + 0.5) * this.w / this.q.dpr, (0.5 - c[1] / c[2] * 0.5) * this.h / this.q.dpr]; }
}
const cache = {}; const hexLin = (c) => typeof c !== 'string' ? c : (cache[c] ??= rgb(c).map((v) => Math.pow(v / 255, 2.2)));
export { TAU, add, clamp, lerp, mod, mul, noise, norm, qFromUp, qMul, qYaw, rng, smooth, sub };
