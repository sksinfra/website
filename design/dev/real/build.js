/*
 * Everything people have built on the land. Two kinds of geometry:
 *   parts    thousands of simple solids (boxes, shafts, cylinders), each with a place, a size, a turn and a moment on the
 *            clock when it arrives. Every structure is a list of parts, so every structure can assemble itself.
 *   ribbons  surfaces swept along a line: the carriageways, ramps, embankments, rails.
 * The clock runs with the page: 0 at the top, then one unit for each of the seven sectors.
 */
import { TAU, clamp, lerp, norm, qFromUp, qMul, qYaw, rng, smooth, noise } from './math.js';
import { AT, HW, RIVER_Y, S0, S1, path, road } from './land.js';

export const MAT = { glass: 10, sign: 9, concrete: 0, lamp: 1, water: 2, windows: 3, steel: 4, dark: 7, sheet: 8 };
const C = {
  board: [176, 171, 161], warm: [188, 178, 160], cool: [158, 155, 148], steel: [146, 151, 154], dark: [44, 46, 50],
  water: [60, 90, 90], roof: [142, 152, 160], lamp: [255, 214, 150], tank: [30, 31, 33],
};
const PAINT = [[214, 202, 176], [220, 215, 204], [208, 178, 160], [172, 190, 200], [204, 178, 122], [158, 104, 82], [182, 194, 168], [184, 180, 172], [222, 210, 190], [196, 160, 130]];
const SHEET = [[96, 122, 140], [150, 156, 158], [84, 118, 104], [170, 172, 170], [120, 74, 62]];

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

export function buildWorks(land, { signs = [] } = {}) {
  const parts = {}, R = rng(20261221), taken = new Set(), cleared = new Set(), KEY = (x, z) => Math.floor(x / 4) * 100003 + Math.floor(z / 4);
  /** Marks a disc of ground as built on. */
  const mark = (x, z, r) => { for (let i = -r; i <= r; i += 3) for (let j = -r; j <= r; j += 3) if (i * i + j * j <= r * r + 4) taken.add(KEY(x + i, z + j)); };
  const markLine = (pts, r) => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 4); for (let k = 0; k <= n; k++) mark(lerp(a[0], b[0], k / n), lerp(a[2], b[2], k / n), r); } };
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

  /* ---------------- the viaduct: it stands from the start, and can be taken back to a drawing (its clock runs from -3 to -2) ---------------- */
  for (let s = AT.valley[0] - 90; s <= AT.valley[1] + 40; s += 10) {
    tag = s;
    const y = road(s), q = yaw(s), when = overValley(s);
    put('box', W(s, 0, y - 1.15), [37, 1.3, 10.3], q, C.board, 0, when, 0.05, -9, 0);
    put('box', W(s, 0, y - 3.3), [15, 3, 10.3], q, C.cool, 0, when, 0.05, -9, 0);
    if (((s - 330) / 10) % 4 === 2) {
      const lit = -2.13 + 0.07 * (s - 330) / 900;
      bar(W(s, 0, y), W(s, 0, y + 11.5), 0.42, C.steel, 4, lit, 0.05, -12, 'box');
      for (const d of [-1, 1]) { bar(W(s, 0, y + 11), W(s, d * 5.4, y + 12.1), 0.26, C.steel, 4, lit + 0.01, 0.05, -12); put('box', W(s, d * 5.8, y + 12), [2.6, 0.34, 0.9], q, C.lamp, 1, lit + 0.01, 0.05, -12, 0); }
    }
  }
  for (const [j, s] of AT.pylons.entries()) {
    tag = s;
    const y = road(s), q = yaw(s), g = Math.min(land.level(s, 0), -20) - 10, h = y - 4.6 - g;
    for (const d of [-6, 6]) put('taper', W(s + d, 0, g + h / 2), [15, h, 7], q, C.board, 0, -2.96 + j * 0.035, 0.17, -h, 0.1);
    // an A along the road, then one mast
    const foot = [W(s - 13, 0, y - 0.6), W(s + 13, 0, y - 0.6)], knee = W(s, 0, y + 50), top = W(s, 0, y + 92);
    for (const f of foot) bar(f, knee, 3.4, C.board, 0, -2.80 + j * 0.03, 0.12, -56, 'box', 3.4);
    bar(knee, top, 3.6, C.board, 0, -2.74 + j * 0.03, 0.14, -96, 'taper', 3.2);
    for (let i = 0; i < 12; i++) for (const d of [-1, 1]) bar(W(s + d * (20 + i * 8.3), 0, y - 0.4), W(s, 0, y + 52 + i * 3.2), 0.34, C.board, 4, overValley(s + d * (20 + i * 8.3)) + 0.045, 0.02, 0);
  }

  /* ---------------- 1. the interchange: a cloverleaf ---------------- */
  const ribbons = ribbon();
  {
    const c = AT.cross, y0 = road(c), over = 9.4;
    const level = (t) => y0 - 3.4 + (over + 3.4) * (1 - smooth(34, 205, Math.abs(t)));       // the cross road climbs over the main one
    const pts = [], END = 270;
    for (let t = -END; t <= END; t += 6) pts.push(W(c, t, level(t)));
    ribbons.sweep(pts, 8.5, { style: 2, t0: 0.54, t1: 0.91, thick: 1.5, side: 0 }); markLine(pts, 13);
    // on both sides it runs on over the hills as the old road it joins: it climbs with the ground, on a low bank
    for (const b of [-1, 1]) {
      const at = (u) => [c + (b > 0 ? 78 : 210) * smooth(330, 900, u), b * u], lie = (u) => { const [s, t] = at(u), f = path.at(s, t); return Math.max(u < 400 ? land.level(s, t) : -99, land.surface(f.x, f.z)); };
      const us = [], low = [], arm = [];
      for (let u = END; u <= (b > 0 ? 560 : 640); u += 6) { us.push(u); low.push(Math.max(lie(u - 5), lie(u), lie(u + 5)) + 0.6); }
      let ys = us.map((u) => Math.max(...us.map((v, i) => low[i] - 0.14 * Math.abs(u - v)))); ys[0] = level(END);
      for (let n = 0; n < 30; n++) ys = ys.map((y, i) => (i === 0 || i === ys.length - 1 ? y : (ys[i - 1] + 2 * y + ys[i + 1]) / 4));
      us.forEach((u, i) => { const p = W(...at(u), ys[i]); arm.push(p); for (let x = -16; x <= 16; x += 4) for (let z = -16; z <= 16; z += 4) if (x * x + z * z < 260) cleared.add(KEY(p[0] + x, p[2] + z)); });
      if (b < 0) arm.reverse();
      ribbons.sweep(arm, 8.5, { style: 2, t0: -9, t1: -9, thick: 0.6 }); ribbons.bank(arm, 8.7, 0.5, 9, 6);
    }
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
      markLine(loop, 8);
      ribbons.sweep(loop, 4.4, { style: 3, t0: 0.48 + 0.05 * (a + 1) + 0.05 * (b + 1), t1: 0.84 + 0.05 * (a + 1), thick: 1 });
      const P = [[c + a * 268, b * 20.5], [c + a * 176, b * 66], [c + a * 78, b * 142], [c + a * 13.5, b * 262]];
      for (let i = 0; i <= 44; i++) {
        const k = i / 44, m = 1 - k, q = [0, 1].map((n) => m * m * m * P[0][n] + 3 * m * m * k * P[1][n] + 3 * m * k * k * P[2][n] + k * k * k * P[3][n]);
        ramp.push(W(q[0], q[1], lerp(road(q[0]) + 0.05, level(262) + 0.05, smooth(0.05, 0.9, k))));
      }
      markLine(ramp, 8);
      ribbons.sweep(ramp, 4.6, { style: 3, t0: 0.55, t1: 0.95, thick: 1 });
    }
  }

  /* ---------------- 2. the town the bypass goes round ---------------- */
  {
    const [a, b] = AT.town, old = [], g = land.level(a + 200, 180), through = (s) => 24 + 118 * Math.sin(Math.PI * clamp((s - a + 40) / (b - a + 80))) ** 0.8;
    for (let s = a - 40; s <= b + 40; s += 8) old.push(W(s, through(s), g + 0.45));
    ribbons.sweep(old, 5, { style: 4, t0: -9, t1: -9, thick: 0.6 }); markLine(old, 8);
    const lane = (p, w) => { ribbons.sweep(p, w, { style: 15, t0: -9, t1: -9, thick: 0.3 }); markLine(p, w + 1); }, streets = [];
    for (let t = 58; t < 330; t += 33) streets.push(t);
    for (const t of streets) { const p = []; for (let s = a - 4; s <= b + 4; s += 8) p.push(W(s, t, g + 0.3)); lane(p, 2.9); }
    for (let s = a + 34; s < b; s += 78) { const p = []; for (let t = 48; t <= 326; t += 8) p.push(W(s, t, g + 0.32)); lane(p, 2.7); }
    const house = (s, t, w, d, h, turn) => {
      tag = s;
      const p = W(s, t, g + h / 2), q = qMul(yaw(s), qYaw(turn)), when = 1.22 + R() * 0.5, col = PAINT[Math.floor(R() * PAINT.length)], up = -h - 1;
      if (Math.abs(t - through(s)) < 13 + d / 2) return;
      mark(p[0], p[2], Math.min(w, d) / 2 + 1);
      put('box', p, [w, h, d], q, col, 3, when, 0.3, up);
      const f = path.at(s, t), on = (ds, dt, y) => [f.x + f.tx * ds + f.rx * dt, g + y, f.z + f.tz * ds + f.rz * dt];
      if (h < 5 && R() < 0.3) { put('gable', on(0, 0, h + 0.9), [w + 0.8, 1.8, d + 0.8], q, SHEET[Math.floor(R() * 5)], MAT.sheet, when, 0.3, up); return; }
      for (const m of [-1, 1]) { put('box', on(0, m * (w / 2 - 0.12), h + 0.42), [0.24, 0.9, d], q, col, 0, when, 0.3, up, 0); put('box', on(m * (d / 2 - 0.12), 0, h + 0.42), [w, 0.9, 0.24], q, col, 0, when, 0.3, up, 0); }
      if (h > 6 && R() < 0.72) put('box', on((R() - 0.5) * d * 0.5, (R() - 0.5) * w * 0.4, h + 1.25), [3.0, 2.5, 3.4], q, col, 0, when, 0.3, up, 0);
      for (let k = R() < 0.25 ? 0 : 1 + Math.floor(R() * 2.2); k > 0; k--) put('cyl', on((R() - 0.5) * d * 0.7, (R() - 0.5) * w * 0.7, h + 1.0), [1.3, 1.7, 1.3], null, R() < 0.7 ? C.tank : C.board, 7, when, 0.3, up, 0);
      if (h > 6 && R() < 0.4) put('box', on(0, (R() < 0.5 ? -1 : 1) * (w / 2 + 0.5), h * 0.5 + 0.6), [1.0, 0.18, d * 0.7], q, col, 0, when, 0.3, up, 0);
    };
    // rows of houses, back to back between the lanes, wall to wall as towns grow
    for (const t of streets) for (const back of [0, 1]) for (let s = a + 4; s < b - 4;) {
      const d = 6.4 + R() * 7.5, w = 10.5 + R() * 2.6, core = 1 - clamp(Math.hypot((s - (a + b) / 2) / 250, (t - 170) / 170)), storeys = Math.max(1, Math.round(1 + R() * 2.1 + core * 2.6 * R() + (R() < 0.05 ? 2.5 : 0)));
      if ((s + d / 2 - a - 34 + 780) % 78 > 5 + d / 2 && (s + d / 2 - a - 34 + 780) % 78 < 73 - d / 2 && R() > 0.10 + 0.16 * (1 - core)) house(s + d / 2, t + (back ? 33 - 3.4 - w / 2 : 3.4 + w / 2), w, d, storeys * 3.25 + 0.4, 0);
      s += d + (R() < 0.62 ? 0.15 : 1.2 + R() * 5);
    }
    // the clock tower at its heart, in red sandstone
    const cx = W((a + b) / 2 + 6, through((a + b) / 2 + 6) + 17, 0), RED = [172, 104, 78], PALE = [206, 188, 160]; tag = (a + b) / 2; mark(cx[0], cx[2], 9);
    let y = g;
    for (const [w, h, col] of [[9, 9, RED], [6.6, 10, RED], [5.4, 7, PALE], [4.2, 4, RED]]) { put('box', [cx[0], y + h / 2, cx[2]], [w, h, w], null, col, 0, 1.5, 0.35, -34); put('box', [cx[0], y + h, cx[2]], [w + 1.3, 0.6, w + 1.3], null, PALE, 0, 1.5, 0.35, -34); y += h; }
    put('ball', [cx[0], y + 0.6, cx[2]], [4, 5, 4], null, PALE, 0, 1.5, 0.35, -34);
  }

  /* ---------------- 3. the river bridge: balanced cantilevers ---------------- */
  {
    AT.piers.forEach((s, j) => {
      tag = s;
      const y = road(s), g = -26, h = y - 10.4 - g, q = yaw(s);
      for (const d of [-3.4, 3.4]) put('box', W(s + d, 0, g + h / 2), [13, h, 2.6], q, C.board, 0, 1.56 + j * 0.06, 0.32, -h, 0.05);
      put('box', W(s, 0, -5), [26, 7, 20], q, C.cool, 0, 1.5 + j * 0.06, 0.18, -10);
      for (let k = 0; k < 11; k++) {
        const deep = 3.1 + 6.6 * (1 - k / 10.5) ** 2.1, when = segment(j, k);
        for (const d of k ? [-1, 1] : [0]) {
          const c = s + d * (3.2 + k * 5.35), yy = road(c), qq = yaw(c), l = k ? 5.4 : 9.4;
          tag = c;
          const up = -hoist(land, j, k, d);
          put('box', W(c, 0, yy - 1.05), [36, 1.1, l], qq, C.board, 0, when, LIFT.dur, up, 0);
          put('box', W(c, 0, yy - 1.5 - deep / 2), [14, deep, l], qq, C.cool, 0, when, LIFT.dur, up, 0);
        }
      }
    });
    // closing pours and the end spans
    for (const s of [2740, 2860, 2622.6, 2977.4]) { tag = s; for (const [w, h, dy] of [[36, 1.1, 1.05], [14, 3.1, 3.05]]) put('box', W(s, 0, road(s) - dy), [w, h, 6], yaw(s), C.board, 0, 2.915, 0.045, 7, 0); }
    for (const s of AT.abut) { tag = s; put('box', W(s, 0, road(s) - 9), [38, 17, 7], yaw(s), C.board, 0, -9, 0.2, 0, 0.3); }
  }

  /* ---------------- 3b. a village road under the embankment, just past the river ---------------- */
  {
    const s = AT.under, fl = road(s) - 13.9, H = 7.4, t0 = 28; tag = s;
    const P = (ds, t, up, size, col, mat = 0) => put('box', W(s + ds, t, fl + up), size, yaw(s), col, mat, -9, 0.1, 0, 0);
    for (const m of [-1, 1]) {
      P(m * 6.7, t0, H / 2 - 0.6, [1.4, H + 1.2, 4.4], C.board); P(m * 4.42, t0 - 0.4, 2.8, [2.0, 5.6, 0.3], C.cool);
      const a = W(s + m * 8.6, t0, 0), b = W(s + m * 13.6, t0 + 15, 0), n = 22;          // the wing walls, opening out and coming down with the bank
      for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, top = lerp(H, 1.4, f); put('box', [lerp(a[0], b[0], f), fl + top / 2 - 0.7, lerp(a[2], b[2], f)], [0.7, top + 1.2, 15.9 / n + 0.02], qYaw(Math.atan2(b[0] - a[0], b[2] - a[2])), C.board, 0, -9, 0.1, 0, 0); }
      bar([a[0], fl + H, a[2]], [b[0], fl + 1.4, b[2]], 0.95, C.cool, 0, -9, 0.1, 0, 'box', 0.5);
    }
    P(0, t0, (5.6 + H) / 2, [1.4, H - 5.6, 9.2], C.board); P(0, t0 + 0.2, H + 0.3, [2.2, 0.6, 18.4], C.cool);
    P(0, t0 - 0.86, 2.8, [0.2, 5.6, 9.2], C.dark, 7); P(0, t0 - 0.7, 1.75, [0.1, 3.1, 5.0], [226, 214, 190]);   // the dark inside, and daylight at the far end
    const p = []; for (let t = t0 - 0.6; t <= 236; t += 6) p.push(W(s, t, t < 84 ? fl + 0.25 : Math.max(land.level(s - 4, t), land.level(s, t), land.level(s + 4, t)) + 0.35));
    ribbons.sweep(p, 3.1, { style: 15, t0: -9, t1: -9, thick: 0.4 }); markLine(p, 6); const g = W(s, 38, 0); mark(g[0], g[2], 15);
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
      const p = W(s, t, 0); mark(p[0], p[2], r + 4);
      put('cyl', [p[0], g + 0.12, p[2]], [r * 2 + 7, 0.3, r * 2 + 7], null, C.cool, 0, when - 0.1, 0.2, -1, 0);
      put('cyl', [p[0], g + h / 2, p[2]], [r * 2, h, r * 2], null, C.board, 0, when, 0.3, -h - 1);
      put('cyl', [p[0], g + h / 2 + 0.08, p[2]], [r * 2 - 2.6, h, r * 2 - 2.6], null, C.water, 2, when + 0.3, 0.4, -h * 0.8);
      put('cyl', [p[0], g + h / 2 + 1.2, p[2]], [3.4, h + 2.4, 3.4], null, C.board, 0, when + 0.05, 0.3, -h);
      put('box', [p[0], g + h + 1.7, p[2]], [r * 2 + 1, 0.6, 1.7], qYaw(when * 9), C.cool, 0, when + 0.25, 0.3, 14, 0);
    };
    tank(a + 62, 92, 27, 6, 3.95); tank(a + 62, 160, 27, 6, 4.05); tank(a + 132, 92, 27, 6, 4.15); tank(a + 132, 160, 27, 6, 4.25);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
      const s = a + 192 + i * 25, t = 86 + j * 56, p = W(s, t, 0), when = 4.1 + i * 0.05 + j * 0.04; tag = s;
      put('box', [p[0], g + 0.12, p[2]], [54, 0.3, 25], yaw(s), C.cool, 0, when - 0.08, 0.2, -1, 0); mark(p[0], p[2], 16); for (const u of [-17, 17]) { const m = W(s, t + u, 0); mark(m[0], m[2], 14); }
      put('box', [p[0], g + 2, p[2]], [48, 4, 20], yaw(s), C.board, 0, when, 0.25, -5);
      put('box', [p[0], g + 2.08, p[2]], [45, 4, 17], yaw(s), C.water, 2, when + 0.25, 0.4, -3.4);
    }
    for (const [s, t, w, h, d] of [[a + 14, 126, 26, 8, 14], [a + 14, 170, 16, 5, 11], [a + 330, 118, 34, 9, 16]]) { tag = s; const p = W(s, t, 0); mark(p[0], p[2], 16); put('box', [p[0], g + h / 2, p[2]], [w, h, d], yaw(s), PAINT[1], 3, 4.12, 0.3, -h); put('box', [p[0], g + h + 0.2, p[2]], [w + 1.2, 0.5, d + 1.2], yaw(s), C.board, 0, 4.12, 0.3, -h, 0); }
    for (const [s0, s1, t0, t1] of [[a - 6, b + 10, 56, 56], [a + 28, a + 28, 44, 230], [a + 174, a + 174, 56, 214]]) { const p = []; for (let k = 0; k <= 24; k++) p.push(W(lerp(s0, s1, k / 24), lerp(t0, t1, k / 24), g + 0.28)); ribbons.sweep(p, 3, { style: 15, t0: -9, t1: -9, thick: 0.3 }); markLine(p, 4); }
    // the elevated reservoir
    const e = W(a + 210, 196, 0); tag = a + 210; mark(e[0], e[2], 13);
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
    const [a, b] = AT.plots, g = land.level((a + b) / 2, 150), PALE = [206, 203, 195], RAIL = [[120, 128, 130], [196, 190, 178], [92, 112, 104], [150, 108, 84]], CORE = [[146, 92, 70], [92, 108, 116], [168, 150, 120], [110, 120, 100], [128, 126, 122]], YARD = [122, 119, 112];
    // everything on one building is placed from its own middle: along the road, across it, above the ground
    const site = (s0, t0, when, h) => { const q = yaw(s0); return (ds, dt, y, size, col, mat = 0, foot = 0, shape = 'box') => put(shape, W(s0 + ds, t0 + dt, g + y), size, shape === 'cyl' ? null : q, col, mat, when, 0.3, -h - 4, foot); };
    const roofs = (B, w, d, h, col, tanks) => {
      for (const m of [-1, 1]) { B(0, m * (w / 2 - 0.12), h + 0.5, [0.24, 1.1, d], col); B(m * (d / 2 - 0.12), 0, h + 0.5, [w, 1.1, 0.24], col); }
      B((R() - 0.5) * d * 0.3, (R() - 0.5) * w * 0.4, h + 1.7, [5.2, 3.4, 4.2], col);
      for (let k = 0; k < tanks; k++) B((R() - 0.5) * d * 0.6, (k / Math.max(1, tanks - 1) - 0.5) * w * 0.66, h + 1.2, [1.9, 2.2, 1.9], C.tank, 7, 0, 'cyl');
    };
    const flats = (s0, t0, w, d, fl, i, when) => {
      const h = fl * 3.25 + 0.5, B = site(s0, t0, when, h), col = PAINT[[1, 7, 3, 8, 6, 2, 0][i % 7]], core = CORE[i % 5], rail = RAIL[i % 4], bays = Math.max(1, Math.floor((w / 2 - 1.9) / 4.7)), step = (w / 2 - 1.9) / bays;
      B(0, 0, h / 2, [w, h, d], col, 3, 0.35);
      for (let k = 1; k <= fl; k++) B(0, 0, k * 3.25 + 0.05, [w + 0.34, 0.26, d + 0.34], PALE);
      for (const m of [-1, 1]) {
        B(m * (d / 2 + 0.3), 0, (h + 3.2) / 2, [3.2, h + 3.2, 1.0], core, 0, 0.3);
        for (const n of [-1, 1]) for (let b1 = 0; b1 < bays; b1++) for (let k = 1; k < fl; k++) {
          const x = n * (1.9 + step * (b1 + 0.5));
          B(m * (d / 2 + 0.8), x, k * 3.25 + 0.06, [step * 0.72, 0.2, 1.7], PALE); B(m * (d / 2 + 1.6), x, k * 3.25 + 0.66, [step * 0.72, 0.98, 0.09], rail, k % 5 === 4 ? 0 : 4);
        }
      }
      roofs(B, w, d, h, col, 3);
      for (let u = -d / 2 - 3; u <= d / 2 + 3; u += 5) for (let v = -w / 2 - 2; v <= w / 2 + 2; v += 5) { const m = W(s0 + u, t0 + v, 0); mark(m[0], m[2], 4); }
    };
    const office = (s0, t0, w, d, fl, i, when) => {
      const h = fl * 3.9 + 0.5, B = site(s0, t0, when, h);
      B(0, 0, h / 2, [w, h, d], [150, 170, 172], MAT.glass, 0.3); B(0, i % 2 ? w / 2 - 2 : 2 - w / 2, h / 2 + 1.4, [5, h + 2.8, d + 0.8], CORE[(i + 1) % 5], 0, 0.3);
      B(0, 0, h + 0.2, [w + 0.7, 0.8, d + 0.7], PALE); B(0, 0, 4.1, [w + 3.4, 0.4, d + 3.4], PALE); roofs(B, w - 1, d - 1, h + 0.4, PALE, 0);
      for (let k = 0; k < 6; k++) B((k % 2 ? 1 : -1) * d * 0.24, (Math.floor(k / 2) - 1) * w * 0.2, h + 1.4, [2.6, 1.8, 2.2], C.steel, 4);
      for (let u = -d / 2 - 3; u <= d / 2 + 3; u += 5) for (let v = -w / 2 - 3; v <= w / 2 + 3; v += 5) { const m = W(s0 + u, t0 + v, 0); mark(m[0], m[2], 4); }
    };
    // roller doors with a canopy over them, along both long sides of a shed
    const doors = (B, across, along, h, n) => { for (const m of [-1, 1]) for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * along / n; B(u, m * (across / 2 + 0.06), 2.6, [0.24, 5.0, 4.4], k % 3 === 1 ? [70, 86, 96] : [172, 174, 170], MAT.sheet); B(u, m * (across / 2 + 1.1), 5.7, [2.4, 0.16, 5.6], [96, 104, 108], 4); } B(0, 0, 0.7, [across + 0.4, 1.4, along + 0.4], [150, 146, 136], 0, 0.2); };
    for (const m of [-1, 1]) {
      for (const t of [118, 226]) { const p = []; for (let s = a - 6; s <= b + 6; s += 8) p.push(W(s, m * t, g + 0.5)); ribbons.sweep(p, 5, { style: 7, t0: 5.95, t1: 6.4, thick: 0.6 }); markLine(p, 7); }
      for (let i = 0; i <= 5; i++) { const s = lerp(a, b, i / 5), p = []; for (let t = HW + 3; t <= 322; t += 7) p.push(W(s, m * t, lerp(road(s) - 1.2, g + 0.52, smooth(HW + 4, 58, t)))); ribbons.sweep(p, 5, { style: 7, t0: 6.05 + i * 0.05, t1: 6.4 + i * 0.05, thick: 0.6 }); markLine(p, 7); }
      for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
        const s = lerp(a, b, (i + 0.5) / 5), t = m * [82, 172, 272][j], deep = j === 0 ? 52 : 84, when = 6.18 + i * 0.05 + j * 0.05 + R() * 0.12, pick = (i * 5 + j * 3 + (m > 0 ? 2 : 0)) % 4;
        tag = s;
        const q = yaw(s);
        if (pick !== 2) { const yard = W(s, t, 0); put('box', [yard[0], g + 0.1, yard[2]], [deep + 6, 0.4, 92], q, YARD, 0, when - 0.12, 0.2, -1, 0); for (let u = -36; u <= 36; u += 12) for (let v = -deep / 2; v <= deep / 2; v += 12) { const m1 = W(s + u, t + v, 0); mark(m1[0], m1[2], 9); } }
        const boxes = (ds, dt, n) => { const B = site(s, t, when + 0.06, 6); for (let k = 0; k < n; k++) for (let l = 0; l < 1 + (k * 7 + i) % 3; l++) B(ds + (k % 2) * 0.3, dt + (k - (n - 1) / 2) * 2.7, 1.6 + l * 2.62, [2.44, 2.59, 12.2], SHEET[(k * 3 + l * 2 + i + j) % 5], MAT.sheet); };
        if (pick === 0) {              // a shed with a saw-tooth roof
          const n = Math.floor(deep / 14), h = 10, sc = SHEET[Math.floor(R() * 5)], B = site(s, t, when, h);
          put('box', W(s, t, g + h / 2), [n * 14, h, 72], q, sc, MAT.sheet, when, 0.3, -h); doors(B, n * 14, 72, h, 6);
          for (let k = 0; k < n; k++) put('gable', W(s, t + (k - (n - 1) / 2) * 14, g + h + 2.2), [14.3, 4.4, 72.8], q, C.roof, MAT.sheet, when, 0.3, -h);
          for (let k = 0; k < n; k++) for (const u of [-24, -8, 8, 24]) B(u, (k - (n - 1) / 2) * 14, h + 4.7, [1.5, 1.1, 3.0], C.steel, 4);
        } else if (pick === 1) {        // two long halls, with a stack of containers between them
          for (const d of [-20, 20]) { const sc = SHEET[Math.floor(R() * 5)], B = site(s + d, t, when, 13); put('box', W(s + d, t, g + 6), [deep, 12, 27], q, sc, MAT.sheet, when, 0.3, -13); put('gable', W(s + d, t, g + 13.6), [28.2, 3.2, deep + 1.4], qMul(q, qYaw(Math.PI / 2)), C.roof, MAT.sheet, when, 0.3, -13);
            for (const e of [-1, 1]) for (let k = 0; k < 5; k++) { const v = (k - 2) * deep / 5.4; B(e * 13.56, v, 2.7, [4.6, 5.2, 0.24], k % 2 ? [172, 174, 170] : [70, 86, 96], MAT.sheet); B(e * 14.6, v, 5.9, [5.8, 0.16, 2.2], [96, 104, 108], 4); }
            for (let k = 0; k < 6; k++) B(0, (k - 2.5) * deep / 6.4, 15.5, [2.8, 1.2, 1.6], C.steel, 4); }
          boxes(0, 0, Math.floor(deep / 5));
        } else if (pick === 2) {        // homes round a garden, or offices in glass
          const glass = (i + j + (m > 0 ? 1 : 0)) % 3 === 0;
          for (let k = 0; k < 5; k++) { const ds = -28 + (k % 3) * 27, dt = k < 3 ? -deep / 4 : deep / 4; (glass && k !== 1 ? office : flats)(s + ds, t + dt, deep / 2 - 9, 15, glass ? 5 + Math.floor(R() * 5) : 7 + Math.floor(R() * 6), k + i * 2 + j, when + k * 0.03); }
        } else {                        // a yard of small units, with containers
          for (let k = 0; k < 8; k++) { const B = site(s - 30 + (k % 4) * 20, t + (k < 4 ? -deep / 4 : deep / 4), when + k * 0.02, 8), w = deep / 2 - 8; B(0, 0, 4, [w, 8, 14], k % 3 ? SHEET[(k * 7) % 5] : PAINT[1], k % 3 ? MAT.sheet : 3, 0.3); if (k % 3) { for (const e of [-1, 1]) B(e * 7.06, 0, 2.3, [4.2, 4.4, 0.22], [172, 174, 170], MAT.sheet); B(0, 0, 8.2, [w + 0.5, 0.4, 14.5], C.roof, 4); } else { B(0, 0, 8.4, [w + 0.3, 0.9, 14.3], PALE); B(3, w * 0.2, 9.6, [1.9, 2.0, 1.9], C.tank, 7, 0, 'cyl'); } }
          boxes(39, 0, Math.floor(deep / 7));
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

  /* ---------------- steel barrier posts along the banks ---------------- */
  for (let s = S0; s < S1; s += 4) if (!carriedAt(s)) { tag = s; const f = path.at(s), y = road(s); for (const t of [-16.9, 16.9]) put('box', [f.x + f.rx * t, y + 0.25, f.z + f.rz * t], [0.16, 1.1, 0.16], yaw(s), C.steel, 4, -9, 0.2, 0, 0); }

  /* ---------------- signs over the road ---------------- */
  // each: s where it stands, t0..t1 its width across the road, y0..y1 above the road, a..b the feet of its frame
  for (const { s, t0, t1, y0, y1, a = -20.4, b = 0, col = [0, 92, 60] } of signs) {
    tag = s;
    const y = road(s), q = yaw(s), at = (t, u, back = 0) => { const p = W(s + back, t, y + u); return p; }, top = y1 + 0.5, low = y1 - 2.0, G = C.steel;
    put('box', at((t0 + t1) / 2, (y0 + y1) / 2), [t1 - t0, y1 - y0, 0.10], q, col, MAT.sign, -9, 0.2, 0, 0);
    for (let k = 0; k <= 5; k++) put('box', at(lerp(t0 + 0.5, t1 - 0.5, k / 5), y1 + 0.1, 0.24), [0.12, 0.7, 0.26], q, G, 4, -9, 0.2, 0, 0);
    for (const back of [0.45, 1.85]) for (const u of [low, top]) put('box', at((a + b) / 2, u, back), [b - a, 0.22, 0.22], q, G, 4, -9, 0.2, 0, 0);
    const n = Math.max(4, Math.round((b - a) / 2.2));
    for (let k = 0; k < n; k++) {
      const p = lerp(a, b, k / n), r = lerp(a, b, (k + 1) / n), e = k % 2;
      for (const back of [0.45, 1.85]) { bar(at(p, e ? top : low, back), at(r, e ? low : top, back), 0.13, G, 4, -9, 0.2, 0); bar(at(p, low, back), at(p, top, back), 0.13, G, 4, -9, 0.2, 0); }
      for (const u of [low, top]) { bar(at(p, u, 0.45), at(p, u, 1.85), 0.11, G, 4, -9, 0.2, 0); bar(at(p, u, e ? 0.45 : 1.85), at(r, u, e ? 1.85 : 0.45), 0.10, G, 4, -9, 0.2, 0); }
    }
    for (const t of [a, b]) {
      const foot = t < -18 ? Math.min(land.level(s, t), y) - 1 - y : 1.6, h = top + 0.2 - foot;
      for (const back of [0.45, 1.85]) put('box', at(t, foot + h / 2, back), [0.42, h, 0.42], q, G, 4, -9, 0.2, 0, 0);
      for (let u = Math.max(foot, 0) + 1; u < top - 1; u += 1.8) bar(at(t, u, 0.45), at(t, u + 1.8, 1.85), 0.12, G, 4, -9, 0.2, 0);
      put('box', at(t, foot + 0.4, 1.15), [1.5, 1.4, 3.2], q, C.board, 0, -9, 0.2, 0, 0);
    }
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
  mainRoad(ribbons);
  return { parts: out, ribbons: ribbons.done(), taken: (x, z) => taken.has(KEY(x, z)), cleared: (x, z) => cleared.has(KEY(x, z)) };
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
    /** An earth bank on both sides of a strip: from its edges, `down` metres below the top, out and down to the ground. */
    bank(pts, w, down, out, drop) {
      let last = null, run = 0;
      pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = norm([b[0] - a[0], 0, b[2] - a[2]]), r = [-d[2], 0, d[0]], row = [];
        if (i) run += Math.hypot(p[0] - pts[i - 1][0], p[2] - pts[i - 1][2]);
        for (const q of [-1, 1]) { const nn = norm([r[0] * q * drop, out, r[2] * q * drop]), e = (u, y) => [p[0] + r[0] * q * u, p[1] - y, p[2] + r[2] * q * u]; row.push(V(e(w - 0.4, down), nn, q * w, run, 10, -9), V(e(w + out, down + drop), nn, q * (w + out), run, 10, -9)); }
        if (last) { idx.push(last[1], last[0], row[0], last[1], row[0], row[1]); idx.push(last[2], last[3], row[3], last[2], row[3], row[2]); }
        last = row;
      });
    },
    done: () => ({ vertices: new Float32Array(F), indices: new Uint32Array(idx), count: idx.length }),
  };
}

/** When the deck over the river is there to carry the road: each cantilever's k-th segment arrives in turn. */
const LIFT = { gap: 0.076, wait: 0.012, dur: 0.062 }, begin = (j, k) => 2.06 + j * 0.02 + k * LIFT.gap, segment = (j, k) => begin(j, k) + LIFT.wait;
const depth = (k) => 3.1 + 6.6 * (1 - k / 10.5) ** 2.1;
/** How far segment k travels up to its place: from a barge, or from the bank. */
function hoist(land, j, k, d) { const s = AT.piers[j] + d * (3.2 + k * 5.35); return k ? Math.max(8, road(s) - 3.2 - depth(k) - Math.max(RIVER_Y + 2.4, land.level(s, 0))) : 4; }
/** The lifting frames at the clock: where each stands on its cantilever, how low its load hangs, and where the barge below it is. */
export function rigs(land, c) {
  if (c < begin(0, 0) + 0.03 || c > 2.965) return [];
  const out = [], edge = (k) => 3.2 + (k - 0.5) * 5.35;
  AT.piers.forEach((s, j) => {
    const f = (c - begin(j, 0)) / LIFT.gap, k = clamp(Math.floor(f), 1, 10), u = f - k, p = clamp((u * LIFT.gap - LIFT.wait) / LIFT.dur), e = 1 - (1 - p) ** 3;
    for (const d of [-1, 1]) {
      const at = s + d * lerp(edge(Math.max(1, k - 1)), edge(k), smooth(0, 0.18, u)), load = s + d * (3.2 + k * 5.35), low = u < 0 ? 0.5 : hoist(land, j, k, d) * (1 - e);
      out.push({ s: at, d, drop: low, barge: land.level(load, 0) < RIVER_Y - 2 ? load + d * 5.35 * smooth(0.72, 1, u) : null });
    }
  });
  return out;
}
/** When the viaduct's deck reaches s: out from each pylon on both sides at once, and in from the two banks. */
export function overValley(s) {
  const a = AT.valley[0] - 90, b = AT.valley[1] + 40, [p, , q] = AT.pylons;
  if (s < a || s > b) return -9;
  if (s < p - 124) return lerp(-2.62, -2.31, (s - a) / (p - 124 - a));
  if (s > q + 124) return lerp(-2.62, -2.31, (b - s) / (b - q - 124));
  return -2.64 + 0.34 * Math.min(...AT.pylons.map((v) => Math.abs(s - v))) / 124;
}
/** What works on the viaduct while its deck grows: a frame at each tip, and a crane beside each pylon. */
export function valleyRigs(c) {
  if (c < -2.985 || c > -2.02) return { frames: [], cranes: 0 };
  const u = (c + 2.64) / 0.34, frames = [];
  if (u > 0.06 && u < 0.99) for (const s of AT.pylons) for (const d of [-1, 1]) frames.push({ s: s + d * 124 * u, d, drop: 9 * (1 - ((u * 12) % 1)) });
  return { frames, cranes: smooth(-2.985, -2.93, c) * (1 - smooth(-2.12, -2.05, c)) };
}
function overRiver(s) {
  if (s > AT.valley[0] - 90 && s < AT.valley[1] + 40) return overValley(s) + 0.04;
  if (s <= AT.abut[0] || s >= AT.abut[1]) return -9;
  let when = 2.96;
  AT.piers.forEach((p, j) => { const k = Math.max(0, (Math.abs(s - p) - 3.2) / 5.35); if (k < 10.4) when = Math.min(when, segment(j, Math.ceil(k)) + LIFT.dur + 0.004); });
  return when;
}

const carriedAt = (s) => (s > AT.valley[0] - 60 && s < AT.valley[1] + 24) || (s > AT.abut[0] && s < AT.abut[1]);     // a structure takes over from the bank
/** The main road: its bank, then four courses of pavement, each laid a little behind the one below it. Style 10 to 13; the shader ends each course at the front. */
function mainRoad({ V, idx }) {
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
  strip([[-half, 0, up, 9], [half, 0, up, 9]]);
  strip([[-half - 17, -9, so, 9], [-half, 0, so, 9, 1], [half, 0, se, 9], [half + 17, -9, se, 9]], carriedAt);
  let under = 0;
  for (const [style, y, w] of courses) {
    for (const [l, r] of [[-w, -2.4], [2.4, w]]) strip([[l, under, [-1, 0], style], [l, y, [-1, 0], style, 1], [l, y, up, style], [r, y, up, style, 1], [r, y, [1, 0], style], [r, under, [1, 0], style]]);
    under = y;
  }
  // concrete barriers on the structures, steel ones on the banks, and a kerbed, planted median between the carriageways
  for (const t of [-17.6, 17.6]) strip([[t - 0.26, 0, [-1, 0], 8], [t - 0.18, 2.5, [-1, 0], 8, 1], [t - 0.18, 2.5, up, 8], [t + 0.18, 2.5, up, 8, 1], [t + 0.18, 2.5, [1, 0], 8], [t + 0.26, 0, [1, 0], 8]], (s) => !carriedAt(s));
  for (const t of [-16.9, 16.9]) { const m = Math.sign(t) * -0.1; strip([[t + m, 1.92, [m * 10, 0.5], 14], [t + m * 2.1, 2.07, [m * 10, 0], 14], [t + m, 2.2, [m * 10, -0.3], 14, 1], [t + m, 2.2, [m * 10, 0.3], 14]], carriedAt); }
  const bare = (s) => !((s > AT.valley[0] - 60 && s < AT.valley[1] + 24) || (s > AT.abut[0] && s < AT.abut[1]));
  strip([[-2.4, 0, [-1, 0], 8], [-2.4, 1.75, [-1, 0], 8, 1], [-2.4, 1.75, up, 8], [-2.12, 1.75, up, 8, 1], [2.12, 1.75, up, 8], [2.4, 1.75, up, 8, 1], [2.4, 1.75, [1, 0], 8], [2.4, 0, [1, 0], 8]]);
  strip([[-2.12, 1.70, up, 16], [2.12, 1.70, up, 16]], (s) => !bare(s));
  strip([[-2.12, 1.70, up, 8], [2.12, 1.70, up, 8]], bare);
}