/*
 * Everything people have built on the land. Two kinds of geometry:
 *   parts    thousands of simple solids (boxes, shafts, cylinders), each with a place, a size, a turn and a moment on the
 *            clock when it arrives. Every structure is a list of parts, so every structure can assemble itself.
 *   ribbons  surfaces swept along a line: the carriageways, ramps, embankments, rails.
 * The clock runs with the page: 0 at the top, then one unit for each of the seven sectors.
 */
import { TAU, clamp, lerp, norm, qFromUp, qMul, qYaw, rng, smooth, noise } from './math.js';
import { AT, DH, HW, S0, S1, road } from './land.js';

export const MAT = { board: 0, lamp: 1, water: 2, windows: 3, steel: 4, leaf: 5, green: 6, dark: 7 };
const C = {
  board: [236, 238, 239], warm: [232, 228, 221], cool: [216, 222, 228], steel: [196, 204, 212], dark: [58, 66, 76],
  water: [120, 158, 178], leaf: [178, 196, 176], leaf2: [198, 208, 190], roof: [206, 212, 217], lamp: [255, 214, 150], green: [0, 166, 81],
};

/* ---- unit solids, centred, one unit across ---- */
function solids() {
  const box = (top = 1) => {
    const v = [], ix = [];
    const quad = (a, b, c, d) => {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      const n = norm([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]), o = v.length / 6;
      for (const p of [a, b, c, d]) v.push(...p, ...n);
      ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
    const h = 0.5, t = 0.5 * top, B = [[-h, -h, -h], [h, -h, -h], [h, -h, h], [-h, -h, h]], T = [[-t, h, -t], [t, h, -t], [t, h, t], [-t, h, t]];
    quad(T[3], T[2], T[1], T[0]); quad(B[0], B[1], B[2], B[3]);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(B[j], B[i], T[i], T[j]); }
    return { v, ix };
  };
  const cyl = (n, top = 1, cap = true) => {
    const v = [], ix = [], k = (1 - top) * 0.5;
    for (let i = 0; i <= n; i++) {
      const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a), l = Math.hypot(1, k);
      v.push(c * 0.5, -0.5, s * 0.5, c / l, k / l, s / l, c * 0.5 * top, 0.5, s * 0.5 * top, c / l, k / l, s / l);
      if (i < n) { const o = i * 2; ix.push(o, o + 1, o + 3, o, o + 3, o + 2); }
    }
    if (cap) {
      const o = v.length / 6;
      v.push(0, 0.5, 0, 0, 1, 0);
      for (let i = 0; i <= n; i++) { const a = i / n * TAU; v.push(Math.cos(a) * 0.5 * top, 0.5, Math.sin(a) * 0.5 * top, 0, 1, 0); if (i < n) ix.push(o, o + 2 + i, o + 1 + i); }
    }
    return { v, ix };
  };
  const ball = () => {
    const v = [], ix = [], R = 7, S = 10;
    for (let r = 0; r <= R; r++) for (let q = 0; q <= S; q++) {
      const a = r / R * Math.PI, b = q / S * TAU, n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
      v.push(n[0] / 2, n[1] / 2, n[2] / 2, ...n);
      if (r < R && q < S) { const o = r * (S + 1) + q; ix.push(o, o + 1, o + S + 2, o, o + S + 2, o + S + 1); }
    }
    return { v, ix };
  };
  const gable = () => {
    const v = [], ix = [], p = (a) => { const [q, r, s] = a, n = norm([(r[1] - q[1]) * (s[2] - q[2]) - (r[2] - q[2]) * (s[1] - q[1]), (r[2] - q[2]) * (s[0] - q[0]) - (r[0] - q[0]) * (s[2] - q[2]), (r[0] - q[0]) * (s[1] - q[1]) - (r[1] - q[1]) * (s[0] - q[0])]), o = v.length / 6; for (const w of a) v.push(...w, ...n); for (let i = 1; i < a.length - 1; i++) ix.push(o, o + i, o + i + 1); };
    const a = [-0.5, -0.5, -0.5], b = [0.5, -0.5, -0.5], c = [0.5, -0.5, 0.5], d = [-0.5, -0.5, 0.5], e = [0, 0.5, -0.5], f = [0, 0.5, 0.5];
    p([d, f, e, a]); p([b, e, f, c]); p([a, e, b]); p([c, f, d]);
    return { v, ix };
  };
  return { box: box(), taper: box(0.62), cyl: cyl(18), rod: cyl(5, 1, false), cone: cyl(18, 0.02, false), ball: ball(), gable: gable() };
}

export function buildWorks(path, land) {
  const parts = {}, R = rng(20261221);
  for (const k of ['box', 'taper', 'cyl', 'rod', 'cone', 'ball', 'gable']) parts[k] = [];
  let tag = 0;                                           // the s a part is filed under, for culling
  /** One part. at: when it arrives on the clock; lift: how far above (or, negative, below) its place it starts. */
  const put = (shape, pos, size, quat, col, mat = 0, at = -9, dur = 0.2, lift = 0, foot = 0.35) => {
    parts[shape].push({ s: tag, pos, size, quat: quat || [0, 0, 0, 1], col, mat, bld: [at, dur, lift, foot] });
  };
  const bar = (a, b, w, col, mat, at, dur, lift, shape = 'rod', d = w) => {
    const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...v);
    put(shape, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [w, l, d], qFromUp(v), col, mat, at, dur, lift, 0);
  };
  const W = (s, t, y) => { const f = path.at(s, t); return [f.x, y, f.z]; };
  const yaw = (s) => { const f = path.at(s); return qYaw(Math.atan2(f.tx, f.tz)); };
  const sag = (a, b, drop, n, r, col, mat, at, span) => {
    let p = a;
    for (let i = 1; i <= n; i++) {
      const k = i / n, q = [lerp(a[0], b[0], k), lerp(a[1], b[1], k) - drop * 4 * k * (1 - k), lerp(a[2], b[2], k)];
      bar(p, q, r, col, mat, at + span * (i - 1) / n, 0.08, 0);
      p = q;
    }
  };

  /* ---------------- the viaduct, standing from the start ---------------- */
  for (let s = AT.valley[0] - 90; s <= AT.valley[1] + 40; s += 10) {
    tag = s;
    const y = road(s), q = yaw(s);
    put('box', W(s, 0, y - 1.15), [37, 1.3, 10.3], q, C.board, 0, -9, 0.2, 0, 0);
    put('box', W(s, 0, y - 3.3), [15, 3, 10.3], q, C.cool, 0, -9, 0.2, 0, 0);
  }
  for (const s of AT.pylons) {
    tag = s;
    const y = road(s), q = yaw(s), g = Math.min(land.level(s, 0), -20) - 10, h = y - 4.6 - g;
    for (const d of [-6, 6]) put('taper', W(s + d, 0, g + h / 2), [15, h, 7], q, C.board, 0, -9, 0.2, 0, 0.1);
    // an A along the road, then one mast
    const foot = [W(s - 13, 0, y - 0.6), W(s + 13, 0, y - 0.6)], knee = W(s, 0, y + 50), top = W(s, 0, y + 92);
    for (const f of foot) bar(f, knee, 3.4, C.board, 0, -9, 0.2, 0, 'box', 3.4);
    bar(knee, top, 3.6, C.board, 0, -9, 0.2, 0, 'taper', 3.2);
    for (let i = 0; i < 12; i++) for (const d of [-1, 1]) bar(W(s + d * (20 + i * 8.3), 0, y - 0.4), W(s, 0, y + 52 + i * 3.2), 0.34, C.board, 4, -9, 0.2, 0);
  }

  /* ---------------- 1. the interchange: a cloverleaf ---------------- */
  const ribbons = ribbon();
  {
    const c = AT.cross, y0 = road(c), over = 9.4;
    const level = (t) => y0 - 3.4 + (over + 3.4) * (1 - smooth(34, 205, Math.abs(t)));       // the cross road climbs over the main one
    const pts = [];
    for (let t = -330; t <= 330; t += 6) pts.push(W(c, t, level(t)));
    ribbons.sweep(pts, 8.5, { style: 2, t0: 0.5, t1: 0.95, thick: 1.5, side: 0 });
    tag = c;
    for (const t of [-27, 0, 27]) for (const d of [-4.5, 4.5]) put('cyl', W(c + d, t, y0 - 3 + (over - 0.6) / 2), [1.7, over + 1.6, 1.7], null, C.board, 0, 0.42, 0.25, -8);
    const r = 46;
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const cs = c + a * (r + 13), ct = b * (r + 20.5), loop = [], ramp = [];
      for (let i = 0; i <= 56; i++) {
        const k = i / 56, w = -Math.PI / 2 - k * Math.PI * 1.5;           // from beside the main road, the long way round, to the cross road
        const s = cs - a * Math.cos(w) * r, t = ct + b * Math.sin(w) * r;
        loop.push(W(s, t, lerp(road(s) + 0.1, level(ct) + 0.1, smooth(0.1, 0.95, k))));
      }
      ribbons.sweep(loop, 4.4, { style: 3, t0: 0.55 + 0.05 * (a + 1) + 0.05 * (b + 1), t1: 1.0 + 0.05 * (a + 1), thick: 1 });
      const P = [[c + a * 268, b * 20.5], [c + a * 176, b * 66], [c + a * 78, b * 142], [c + a * 13.5, b * 262]];
      for (let i = 0; i <= 44; i++) {
        const k = i / 44, m = 1 - k, q = [0, 1].map((n) => m * m * m * P[0][n] + 3 * m * m * k * P[1][n] + 3 * m * k * k * P[2][n] + k * k * k * P[3][n]);
        ramp.push(W(q[0], q[1], lerp(road(q[0]) + 0.05, level(262) + 0.05, smooth(0.05, 0.9, k))));
      }
      ribbons.sweep(ramp, 4.6, { style: 3, t0: 0.6, t1: 1.12, thick: 1 });
    }
  }

  /* ---------------- 2. the town the bypass goes round ---------------- */
  {
    const [a, b] = AT.town, old = [];
    for (let s = a - 40; s <= b + 40; s += 8) old.push(W(s, 24 + 118 * Math.sin(Math.PI * clamp((s - a + 40) / (b - a + 80))) ** 0.8, 35.5 + 0.4));
    ribbons.sweep(old, 4.2, { style: 4, t0: -9, t1: -9, thick: 0.6 });
    const g = land.level(a + 200, 180);
    for (let s = a + 10; s < b - 6; s += 21) for (let t = 62; t < 322; t += 19) {
      const mid = 24 + 118 * Math.sin(Math.PI * clamp((s - a + 40) / (b - a + 80))) ** 0.8;
      if (Math.abs(t - mid) < 14 || R() < 0.1 || (Math.round((s - a) / 21) % 5 === 4)) continue;
      const core = 1 - clamp(Math.hypot((s - (a + b) / 2) / 230, (t - 185) / 160)), h = 5 + R() * 6 + core * core * 26 * R(), w = 11 + R() * 6, d = 9 + R() * 6;
      tag = s;
      const p = W(s + R() * 4, t + R() * 4, g + h / 2), q = qMul(yaw(s), qYaw((R() - 0.5) * 0.16)), when = 1.25 + R() * 0.55, col = R() < 0.3 ? C.warm : C.board;
      put('box', p, [w, h, d], q, col, 3, when, 0.3, -h);
      if (R() < 0.34 && h < 13) put('gable', [p[0], g + h + 1.7, p[2]], [w + 0.8, 3.4, d + 0.8], q, C.roof, 0, when, 0.3, -h);
      else if (R() < 0.5) put('box', [p[0] + 1.5, g + h + 1.1, p[2] + 1], [w * 0.36, 2.2, d * 0.4], q, C.cool, 0, when, 0.3, -h);
    }
    // the clock tower at its heart
    const cx = W((a + b) / 2 + 6, 116, 0); tag = (a + b) / 2;
    let y = g;
    for (const [w, h] of [[12, 13], [9, 13], [7, 11], [5.4, 5]]) { put('box', [cx[0], y + h / 2, cx[2]], [w, h, w], null, C.board, 0, 1.55, 0.35, -44); put('box', [cx[0], y + h, cx[2]], [w + 1.6, 0.8, w + 1.6], null, C.cool, 0, 1.55, 0.35, -44); y += h; }
    put('ball', [cx[0], y + 0.6, cx[2]], [5, 6.4, 5], null, C.board, 0, 1.55, 0.35, -44);
  }

  /* ---------------- 3. the river bridge: balanced cantilevers ---------------- */
  {
    AT.piers.forEach((s, j) => {
      tag = s;
      const y = road(s), g = -26, h = y - 10.4 - g, q = yaw(s);
      for (const d of [-3.4, 3.4]) put('box', W(s + d, 0, g + h / 2), [13, h, 2.6], q, C.board, 0, 2.02 + j * 0.05, 0.28, -h, 0.05);
      put('box', W(s, 0, -8), [26, 7, 20], q, C.cool, 0, 1.98 + j * 0.05, 0.18, -10);
      for (let k = 0; k < 11; k++) {
        const deep = 3.1 + 6.6 * (1 - k / 10.5) ** 2.1, when = segment(j, k);
        for (const d of k ? [-1, 1] : [0]) {
          const c = s + d * (3.2 + k * 5.35), yy = road(c), qq = yaw(c), l = k ? 5.4 : 9.4;
          tag = c;
          put('box', W(c, 0, yy - 1.05), [36, 1.1, l], qq, C.board, 0, when, 0.13, -26, 0);
          put('box', W(c, 0, yy - 1.5 - deep / 2), [14, deep, l], qq, C.cool, 0, when, 0.13, -26, 0);
        }
      }
    });
    // the river, a sheet of tinted acrylic
    const flow = [];
    for (let t = -408; t <= 408; t += 12) flow.push(W(AT.river + 46 * Math.sin(t / 120), t, -2.2));
    ribbons.sweep(flow, 134, { style: 20, t0: -9, t1: -9, thick: 3 });
    // closing pours and the end spans
    for (const s of [2740, 2860, 2622.6, 2977.4]) { tag = s; for (const [w, h, dy] of [[36, 1.1, 1.05], [14, 3.1, 3.05]]) put('box', W(s, 0, road(s) - dy), [w, h, 6], yaw(s), C.board, 0, 2.86, 0.1, 10, 0); }
    for (const s of AT.abut) { tag = s; put('box', W(s, 0, road(s) - 9), [38, 17, 7], yaw(s), C.board, 0, -9, 0.2, 0, 0.3); }
  }

  /* ---------------- 4. the railway: track, masts, wires ---------------- */
  {
    const [a, b] = AT.rail, tracks = [-46, -53.5], lay = (s) => 3.05 + 0.55 * (s - a) / (b - a);
    const bed = [], pts = (t, dy) => { const p = []; for (let s = a - 60; s <= b + 60; s += 8) p.push(W(s, t, road(s) - 3.1 + dy)); return p; };
    for (const p of pts(-49.75, 0)) bed.push(p);
    ribbons.sweep(bed, 8.6, { style: 5, t0: -9, t1: -9, thick: 1.2, side: 6 });
    for (const t of tracks) {
      for (const g of [-0.95, 0.95]) ribbons.sweep(pts(t + g, 0.66), 0.13, { style: 6, t0: lay(a) - 0.04, t1: lay(b) + 0.02, thick: 0.34 });
      for (let s = a - 56; s < b + 56; s += 2.6) { tag = s; put('box', W(s, t, road(s) - 2.82), [3.4, 0.4, 0.95], yaw(s), C.board, 0, lay(s) - 0.05, 0.1, 3.5, 0); }
    }
    let prev = null;
    for (let s = a - 40; s <= b + 40; s += 46) {
      tag = s;
      const y = road(s) - 3.1, when = lay(s) + 0.08, q = yaw(s);
      for (const t of [-41.2, -58.4]) bar(W(s, t, y - 1), W(s, t, y + 12.4), 0.62, C.steel, 4, when, 0.2, -13, 'box');
      put('box', W(s, -49.8, y + 11.7), [18, 0.55, 0.55], q, C.steel, 4, when + 0.03, 0.2, 9, 0);
      for (const t of tracks) bar(W(s, t, y + 11.6), W(s, t, y + 7.9), 0.24, C.steel, 4, when + 0.05, 0.2, 9);
      const here = tracks.map((t) => [W(s, t, y + 7.4), W(s, t, y + 9.6)]);
      if (prev) here.forEach(([c, m], i) => {
        const [c0, m0] = prev[i];
        sag(c0, c, 0, 1, 0.17, C.dark, 7, when + 0.12, 0.05);
        sag(m0, m, 1.35, 6, 0.15, C.dark, 7, when + 0.12, 0.05);
        for (let k = 1; k < 6; k++) { const f = k / 6, x = lerp(c0[0], c[0], f), z = lerp(c0[2], c[2], f), yy = lerp(c0[1], c[1], f); bar([x, yy, z], [x, yy + 2.2 - 1.35 * 4 * f * (1 - f), z], 0.1, C.dark, 7, when + 0.17, 0.05, 0); }
      });
      prev = here;
    }
  }

  /* ---------------- 5. water: tanks, basins, the main ---------------- */
  {
    const [a, b] = AT.water, g = land.level((a + b) / 2, 140), tank = (s, t, r, h, when) => {
      tag = s;
      const p = W(s, t, 0);
      put('cyl', [p[0], g + h / 2, p[2]], [r * 2, h, r * 2], null, C.board, 0, when, 0.3, -h - 1);
      put('cyl', [p[0], g + h / 2 + 0.08, p[2]], [r * 2 - 2.6, h, r * 2 - 2.6], null, C.water, 2, when + 0.3, 0.4, -h * 0.8);
      put('cyl', [p[0], g + h / 2 + 1.2, p[2]], [3.4, h + 2.4, 3.4], null, C.board, 0, when + 0.05, 0.3, -h);
      put('box', [p[0], g + h + 1.7, p[2]], [r * 2 + 1, 0.6, 1.7], qYaw(when * 9), C.cool, 0, when + 0.25, 0.3, 14, 0);
    };
    tank(a + 62, 92, 27, 6, 3.95); tank(a + 62, 160, 27, 6, 4.05); tank(a + 132, 92, 27, 6, 4.15); tank(a + 132, 160, 27, 6, 4.25);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
      const s = a + 192 + i * 25, t = 86 + j * 56, p = W(s, t, 0), when = 4.1 + i * 0.05 + j * 0.04; tag = s;
      put('box', [p[0], g + 2, p[2]], [48, 4, 20], yaw(s), C.board, 0, when, 0.25, -5);
      put('box', [p[0], g + 2.08, p[2]], [45, 4, 17], yaw(s), C.water, 2, when + 0.25, 0.4, -3.4);
    }
    // the elevated reservoir
    const e = W(a + 210, 196, 0); tag = a + 210;
    for (let i = 0; i < 8; i++) { const k = i / 8 * TAU; put('cyl', [e[0] + Math.cos(k) * 8.6, g + 13, e[2] + Math.sin(k) * 8.6], [1.5, 26, 1.5], null, C.board, 0, 4.2, 0.35, -27); }
    for (const y of [9, 18]) put('cyl', [e[0], g + y, e[2]], [18.6, 0.9, 18.6], null, C.cool, 0, 4.28, 0.3, -20);
    put('cyl', [e[0], g + 31.5, e[2]], [24, 11, 24], null, C.board, 0, 4.4, 0.3, 26, 0); put('cone', [e[0], g + 39.2, e[2]], [24.6, 4.6, 24.6], null, C.roof, 0, 4.46, 0.3, 30, 0);
    // the main, laid length by length beside the road
    for (let s = a - 120; s < b + 170; s += 12) {
      tag = s;
      const y = road(s) - 1.7, when = 3.72 + 0.7 * (s - a + 120) / (b - a + 290);
      bar(W(s - 5.7, 33, y), W(s + 5.7, 33, y), 3.5, C.board, 0, when, 0.12, 12, 'cyl');
      put('cyl', W(s - 6, 33, y), [4.1, 0.7, 4.1], qFromUp([path.at(s).tx, 0, path.at(s).tz]), C.cool, 0, when, 0.12, 12, 0);
      put('box', W(s, 33, y - 3.1), [2.6, 4, 1.4], yaw(s), C.cool, 0, when - 0.06, 0.12, -4);
    }
  }

  /* ---------------- 6. transmission: towers and conductors ---------------- */
  {
    const [a, b] = AT.power, n = 7, spots = [];
    for (let i = 0; i < n; i++) spots.push([lerp(a, b, i / (n - 1)), lerp(-345, 345, i / (n - 1)) + (i === 3 ? 58 : 0)]);
    const f0 = path.at(...spots[0]), f1 = path.at(...spots[n - 1]), dir = norm([f1.x - f0.x, 0, f1.z - f0.z]), across = [-dir[2], 0, dir[0]];
    let prev = null;
    spots.forEach(([s, t], i) => {
      tag = s;
      const f = path.at(s, t), g = land.level(s, t) - 0.5, when = 5.02 + i * 0.075, H = 58;
      const half = (y) => y < 0.6 ? lerp(5.6, 1.5, y / 0.6) : lerp(1.5, 0.9, (y - 0.6) / 0.4);
      const at = (y, u, v) => { const w = half(y); return [f.x + across[0] * u * w + dir[0] * v * w, g + y * H, f.z + across[2] * u * w + dir[2] * v * w]; };
      const L = [0, 0.16, 0.3, 0.42, 0.52, 0.6, 0.7, 0.8, 0.9, 1], legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (let k = 0; k < L.length - 1; k++) for (let q = 0; q < 4; q++) {
        const [u, v] = legs[q], [u2, v2] = legs[(q + 1) % 4], w = when + k * 0.022, r = k < 5 ? 0.42 : 0.32;
        bar(at(L[k], u, v), at(L[k + 1], u, v), r, C.steel, 4, w, 0.1, 6, 'box');
        bar(at(L[k], u, v), at(L[k + 1], u2, v2), 0.24, C.steel, 4, w + 0.02, 0.1, 6);
        bar(at(L[k], u2, v2), at(L[k + 1], u, v), 0.24, C.steel, 4, w + 0.02, 0.1, 6);
      }
      const tips = [];
      for (const [y, l] of [[0.66, 11], [0.79, 9.4], [0.92, 7.8]]) for (const u of [-1, 1]) {
        const tip = [f.x + across[0] * u * l, g + (y + 0.012) * H, f.z + across[2] * u * l], w = when + 0.22;
        for (const v of [-1, 1]) { bar(at(y - 0.03, u, v), tip, 0.3, C.steel, 4, w, 0.1, 5); bar(at(y + 0.045, u, v), tip, 0.26, C.steel, 4, w, 0.1, 5); }
        bar(tip, [tip[0], tip[1] - 3.2, tip[2]], 0.42, C.dark, 7, w + 0.04, 0.1, 5);
        tips.push([tip[0], tip[1] - 3.2, tip[2]]);
      }
      tips.push([f.x, g + H, f.z]);
      if (prev) tips.forEach((p, k) => sag(prev[k], p, k === 6 ? 5 : 8.5, 12, k === 6 ? 0.16 : 0.2, C.dark, 7, 5.42 + i * 0.055 + k * 0.008, 0.16));
      prev = tips;
    });
  }

  /* ---------------- 7. plots: roads, sheds, power, light ---------------- */
  {
    const [a, b] = AT.plots, g = land.level((a + b) / 2, 150);
    for (const m of [-1, 1]) {
      for (const t of [118, 226]) { const p = []; for (let s = a - 6; s <= b + 6; s += 8) p.push(W(s, m * t, g + 0.5)); ribbons.sweep(p, 5, { style: 7, t0: 5.95, t1: 6.4, thick: 0.6 }); }
      for (let i = 0; i <= 5; i++) { const s = lerp(a, b, i / 5), p = []; for (let t = HW + 3; t <= 322; t += 7) p.push(W(s, m * t, lerp(road(s) - 1.2, g + 0.52, smooth(HW + 4, 58, t)))); ribbons.sweep(p, 5, { style: 7, t0: 6.05 + i * 0.05, t1: 6.4 + i * 0.05, thick: 0.6 }); }
      for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
        const s = lerp(a, b, (i + 0.5) / 5), t = m * [82, 172, 272][j], deep = j === 0 ? 52 : 84, when = 6.18 + i * 0.05 + j * 0.05 + R() * 0.12, pick = (i * 5 + j * 3 + (m > 0 ? 2 : 0)) % 4;
        tag = s;
        const q = yaw(s);
        if (pick === 0) {              // a shed with a saw-tooth roof
          const n = Math.floor(deep / 14), h = 10;
          put('box', W(s, t, g + h / 2), [n * 14, h, 72], q, C.board, 3, when, 0.3, -h);
          for (let k = 0; k < n; k++) put('gable', W(s, t + (k - (n - 1) / 2) * 14, g + h + 2.2), [14, 4.4, 72], q, C.roof, 0, when, 0.3, -h);
        } else if (pick === 1) {        // two long halls
          for (const d of [-20, 20]) { put('box', W(s + d, t, g + 6), [deep, 12, 27], q, C.warm, 3, when, 0.3, -13); put('gable', W(s + d, t, g + 13.6), [27.8, 3.2, deep + 1], qMul(q, qYaw(Math.PI / 2)), C.roof, 0, when, 0.3, -13); }
        } else if (pick === 2) {        // offices
          for (let k = 0; k < 5; k++) { const h = 14 + R() * 30; put('box', W(s - 28 + (k % 3) * 27, t + (k < 3 ? -deep / 4 : deep / 4), g + h / 2), [deep / 2 - 9, h, 17], q, k % 2 ? C.board : C.cool, 3, when + k * 0.03, 0.3, -h); }
        } else {                        // a yard of small units and a tank
          for (let k = 0; k < 8; k++) put('box', W(s - 30 + (k % 4) * 20, t + (k < 4 ? -deep / 4 : deep / 4), g + 4), [deep / 2 - 8, 8, 14], q, k % 3 ? C.board : C.warm, 3, when + k * 0.02, 0.25, -9);
        }
      }
    }
  }
  // lamps along the last stretch
  for (let s = AT.plots[0] - 230; s < S1 - 60; s += 44) {
    tag = s;
    const y = road(s), when = s < AT.plots[1] + 60 ? 5.9 + 0.5 * (s - AT.plots[0] + 230) / 800 : 6.6;
    bar(W(s, 0, y), W(s, 0, y + 12.5), 0.5, C.steel, 4, when, 0.2, -13, 'box');
    for (const d of [-1, 1]) { bar(W(s, 0, y + 12), W(s, d * 5.4, y + 13.1), 0.3, C.steel, 4, when + 0.03, 0.2, -13); put('box', W(s, d * 5.8, y + 13), [2.6, 0.34, 0.9], yaw(s), C.lamp, 1, when + 0.05, 0.2, -13, 0); }
  }

  /* ---------------- trees: one ball each, as on an architect's model ---------------- */
  for (let i = 0; i < 9000; i++) {
    const s = lerp(S0 + 80, S1 - 80, R()), side = R() < 0.5 ? -1 : 1, t = side * (28 + 290 * Math.pow(R(), 1.25)), f = path.at(s, t);
    if (noise(f.x / 74 + 9, f.z / 74 + 4) < 0.52 + R() * 0.16) continue;
    const inside = (a, b, l, r, m = 0) => s > a - m && s < b + m && t > l && t < r;
    if (inside(...AT.valley, -400, 400, -60) || inside(AT.cross - 270, AT.cross + 270, -290, 290) || inside(...AT.town, 40, 330) || inside(2690, 2910, -400, 400) || inside(...AT.rail, -76, -20, 60)
      || inside(...AT.water, 20, 250, 20) || inside(...AT.plots, -330, 330, 10) || inside(AT.cut - 90, AT.cut + 90, -52, 52)) continue;
    const y = land.level(s, t), d = 3.4 + R() * 4.2;
    if (y < -20) continue;
    tag = s;
    put('ball', [f.x, y + d * 0.42, f.z], [d, d * (0.95 + R() * 0.35), d], null, R() < 0.5 ? C.leaf : C.leaf2, 5, -9, 0.2, 0, 0.6);
  }

  /* ---------------- pack ---------------- */
  const shapes = solids(), BIN = 420, out = [];
  for (const k in parts) {
    const { v, ix } = shapes[k], bins = new Map();
    for (const p of parts[k]) { const b = Math.floor((p.s - S0) / BIN); if (!bins.has(b)) bins.set(b, []); bins.get(b).push(p); }
    const groups = [];
    for (const [b, list] of bins) {
      const buf = new ArrayBuffer(list.length * 60), F = new Float32Array(buf), U = new Uint8Array(buf);
      list.forEach((p, i) => {
        const o = i * 15;
        F.set(p.pos, o); F.set(p.size, o + 3); F.set(p.quat, o + 6);
        U.set([...p.col, p.mat], (o + 10) * 4);
        F.set(p.bld, o + 11);
      });
      groups.push({ s0: S0 + b * BIN, s1: S0 + (b + 1) * BIN, data: buf, count: list.length });
    }
    out.push({ shape: k, vertices: new Float32Array(v), indices: new Uint16Array(ix), groups });
  }
  mainRoad(path, ribbons);
  return { parts: out, ribbons: ribbons.done() };
}

/* ---- ribbons ---- */
function ribbon() {
  const F = [], idx = [];
  const V = (p, n, u, v, style, at) => { F.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, style, at); return F.length / 10 - 1; };
  return {
    V, idx,
    /** Sweeps a flat strip of half-width w along pts, with an edge of the given thickness, and a slope of `side` metres if it sits on a bank. */
    sweep(pts, w, { style, t0, t1, thick = 0, side = 0 }) {
      const n = pts.length;
      let run = 0, last = null;
      const total = pts.reduce((a, p, i) => i ? a + Math.hypot(p[0] - pts[i - 1][0], p[2] - pts[i - 1][2]) : 0, 0);
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], d = norm([b[0] - a[0], 0, b[2] - a[2]]), r = [-d[2], 0, d[0]], p = pts[i];
        if (i) run += Math.hypot(p[0] - pts[i - 1][0], p[2] - pts[i - 1][2]);
        const at = lerp(t0, t1, run / total), e = (u, dy, out = 0) => [p[0] + r[0] * (u + Math.sign(u) * out), p[1] + dy, p[2] + r[2] * (u + Math.sign(u) * out)];
        const row = [V(e(-w, 0), [0, 1, 0], -w, run, style, at), V(e(w, 0), [0, 1, 0], w, run, style, at)];
        if (thick) for (const u of [-w, w]) { const nn = side ? norm([r[0] * Math.sign(u) * thick, side, r[2] * Math.sign(u) * thick]) : [r[0] * Math.sign(u), 0, r[2] * Math.sign(u)]; row.push(V(e(u, 0), nn, u, run, 1, at), V(e(u, -thick * (side ? 3 : 1), side), nn, u, run, 1, at)); }
        if (last) for (let k = 0; k < row.length; k += 2) idx.push(last[k], last[k + 1], row[k + 1], last[k], row[k + 1], row[k]);
        last = row;
      }
    },
    done: () => ({ vertices: new Float32Array(F), indices: new Uint32Array(idx), count: idx.length }),
  };
}

/** When the deck over the river is there to carry the road: each cantilever's k-th segment arrives in turn. */
const segment = (j, k) => 2.28 + j * 0.03 + k * 0.048;
function overRiver(s) {
  if (s <= AT.abut[0] || s >= AT.abut[1]) return -9;
  let when = 2.95;
  AT.piers.forEach((p, j) => { const k = Math.max(0, (Math.abs(s - p) - 3.2) / 5.35); if (k < 10.4) when = Math.min(when, segment(j, k) + 0.12); });
  return when;
}

/** The main road: its bank, then four courses of pavement, each laid a little behind the one below it. Style 10 to 13; the shader ends each course at the front. */
function mainRoad(path, { V, idx }) {
  const step = 8, half = HW, courses = [[10, 0.35, 17.2], [11, 0.75, 16.9], [12, 1.15, 16.6], [13, 1.5, 16.3]];
  const strip = (cols, skip) => {
    let last = null;
    for (let s = S0; s <= S1; s += step) {
      if (skip && skip(s)) { last = null; continue; }
      const f = path.at(s), y = road(s) - 1.5, when = overRiver(s), row = cols.map(([t, dy, n, style]) => V([f.x + f.rx * t, y + dy, f.z + f.rz * t], [f.rx * n[0], n[1], f.rz * n[0]], t, s, style, when));
      if (last) for (let k = 0; k < row.length - 1; k++) if (cols[k][3] === cols[k + 1][3] && !cols[k][4]) idx.push(last[k], last[k + 1], row[k + 1], last[k], row[k + 1], row[k]);
      last = row;
    }
  };
  const up = [0, 1], so = [-0.45, 0.89], se = [0.45, 0.89];
  const carried = (s) => (s > AT.valley[0] - 60 && s < AT.valley[1] + 24) || (s > AT.abut[0] && s < AT.abut[1]);     // a structure takes over from the bank
  strip([[-half, 0, up, 9], [half, 0, up, 9]]);
  strip([[-half - 17, -9, so, 9], [-half, 0, so, 9, 1], [half, 0, se, 9], [half + 17, -9, se, 9]], carried);
  let under = 0;
  for (const [style, y, w] of courses) {
    for (const [l, r] of [[-w, -2.4], [2.4, w]]) strip([[l, under, [-1, 0], style], [l, y, [-1, 0], style, 1], [l, y, up, style], [r, y, up, style, 1], [r, y, [1, 0], style], [r, under, [1, 0], style]]);
    under = y;
  }
  // kerbs and barriers
  for (const t of [-17.6, 17.6]) strip([[t - 0.22, 0, [-1, 0], 8], [t - 0.22, 2.4, [-1, 0], 8, 1], [t - 0.22, 2.4, up, 8], [t + 0.22, 2.4, up, 8, 1], [t + 0.22, 2.4, [1, 0], 8], [t + 0.22, 0, [1, 0], 8]]);
  strip([[-2.4, 0, [-1, 0], 8], [-2.4, 1.75, [-1, 0], 8, 1], [-2.4, 1.75, up, 8], [2.4, 1.75, up, 8, 1], [2.4, 1.75, [1, 0], 8], [2.4, 0, [1, 0], 8]]);
}
