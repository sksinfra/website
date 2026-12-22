/*
 * The interchange: a cloverleaf. The cross road goes over the main one on a girder bridge between two banks. Loops and outer
 * ramps join both roads by lanes of their own, which run beside the carriageway and then taper off into it.
 *
 * o is metres along the main road from the middle of the interchange, t metres to the right of the main road.
 */
import { clamp, lerp, norm, smooth } from './math.js';
import { AT, JOINS, climb, lane, path, road } from './land.js';

const C0 = AT.cross, R = 46, LOOP = JOINS.loop, LANE = 20.5, SIDE = 13, TOP = 66.5, OFF = JOINS.off, END = JOINS.end, DECK = 56, JOIN = 258, OVER = 9.8, SLOPE = 15 / 27;

/** Where the main road's steel barrier stands at s; null where a ramp goes through it. */
export const guard = (s) => { const d = Math.abs(s - C0); return (d > LOOP + 3 && d < 88) || (d > 229 && d < OFF) ? null : Math.max(16.9, lane(s) + 0.7); };
/** The moment on the clock at which the paving of the main road reaches s. */
const laid = (s) => (s < 1990 ? 0.5 + 0.5 * (s - 1330) / 660 : 1 + 0.4 * (s - 1990) / 170) + 0.012;

export function interchange({ ribbons, put, W, yaw, mark, clear, land, C, file }) {
  const y0 = road(C0), q0 = yaw(C0), up = [0, 1, 0];
  const level = (t) => y0 - 3.4 + (OVER + 3.4) * (1 - smooth(DECK, 264, Math.abs(t)));       // the cross road: up on its banks to the bridge
  const hour = (t) => lerp(0.54, 0.91, (t + 270) / 540);                                      // when it gets to t
  const across = (o, a, b, step = 6, y = 0) => { const n = Math.ceil(Math.abs(b - a) / step), p = []; for (let i = 0; i <= n; i++) { const t = lerp(a, b, i / n); p.push(W(C0 + o, t, level(t) + y)); } return p; };
  const free = (pts, w) => pts.forEach((p) => { const q = path.find(p[0], p[2]); mark(p[0], p[2], w + 1.8 * Math.max(0, p[1] - land.level(q.s, q.t))); });
  /** An earth bank beside a paved strip: a shoulder, then a slope down into the ground. side 0: on both sides. */
  const bank = (pts, w, side, out, time) => {
    for (const q of side ? [side] : [-1, 1]) {
      const l = Math.hypot(1, SLOPE), n = [q * SLOPE / l, 1 / l], edge = typeof w === 'function' ? w : () => w;
      ribbons.loft(pts, [[(i) => q * (edge(i) - 0.2), -0.07, 0, 1, 18], [(i) => q * (edge(i) + 1.5), -0.16, 0, 1, 19, 1], [(i) => q * (edge(i) + 1.5), -0.16, ...n, 30], [(i) => q * (edge(i) + 1.5 + out), -0.16 - out * SLOPE, ...n, 34]], { style: 9, v: C0, ...time });
    }
  };
  /** A steel barrier beside a strip, `out` metres to the right of its middle, on posts. */
  const steel = (pts, out, time) => {
    const at = typeof out === 'function' ? out : () => out, m = (i) => -Math.sign(at(i)) * 0.1, s0 = -Math.sign(at(0));
    ribbons.loft(pts, [[(i) => at(i) + m(i), 0.42, s0, 0.5], [(i) => at(i) + 2.1 * m(i), 0.57, s0, 0], [(i) => at(i) + m(i), 0.72, s0, -0.3]], { style: 14, ...time });
    let rest = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]), d = [(b[0] - a[0]) / l, (b[2] - a[2]) / l], k0 = time.at ? time.at(i) : lerp(time.t0, time.t1, i / (pts.length - 1));
      for (; rest < l; rest += 4) { const k = rest / l, o = lerp(at(i - 1), at(i), k), x = lerp(a[0], b[0], k) - d[1] * o, z = lerp(a[2], b[2], k) + d[0] * o; file(path.find(x, z).s); put('box', [x, lerp(a[1], b[1], k) + 0.2, z], [0.16, 1.1, 0.16], q0, C.steel, 4, k0, 0.02, 0, 0); }
      rest -= l;
    }
  };
  /** The painted nose between two roads that part: rows of a point on either edge. */
  const nose = (rows, at) => {
    let run = 0; const out = rows.map(([a, b], i) => { const w = Math.hypot(b[0] - a[0], b[2] - a[2]) / 2; if (i) run += Math.hypot(a[0] - rows[i - 1][0][0], a[2] - rows[i - 1][0][2]); return [[a, up, -w, run], [b, up, w, run]]; });
    const [a, b] = rows[rows.length - 1], [c, d] = rows[rows.length - 2], on = (p, q) => [p[0] + (p[0] - q[0]) * 1.4, p[1] - 3, p[2] + (p[2] - q[2]) * 1.4], n = norm([a[0] - c[0], 4, a[2] - c[2]]);
    ribbons.quilt(out, 17, at); ribbons.quilt([[[a, n, 30, C0], [b, n, 30, C0]], [[on(a, c), n, 34, C0], [on(b, d), n, 34, C0]]], 9, at);
  };

  /* ---- the cross road, and the bridge ---- */
  const main = across(0, -270, 270);
  ribbons.sweep(main, 8.5, { style: 2, t0: 0.54, t1: 0.91, thick: 0.6 }); free(main, 11);
  const over = { t0: hour(-DECK), t1: hour(DECK) }, soffit = OVER - 0.62, cap = soffit - 1.96, foot = -7.5;
  ribbons.loft(across(0, -DECK - 1, DECK + 1), [[-17.6, -0.62, 0, -1], [17.6, -0.62, 0, -1]], { style: 1, ...over });
  for (const a of [-1, 1]) ribbons.loft(across(a * 17.75, -DECK - 2, DECK + 2), [[-0.24, 0, -1, 0], [-0.15, 1.05, -1, 0, , 1], [-0.15, 1.05, 0, 1], [0.15, 1.05, 0, 1, , 1], [0.15, 1.05, 1, 0], [0.24, -1.1, 1, 0]], { style: 8, ...over });
  const arms = {};
  file(C0);
  [[-DECK - 0.4, -27], [-27, 0], [0, 27], [27, DECK + 0.4]].forEach(([a, b], i) => { for (let k = -3; k <= 3; k++) put('box', W(C0 + k * 5.3, (a + b) / 2, y0 + soffit - 0.98), [b - a - 0.5, 1.96, 0.8], q0, C.board, 0, 0.55 + i * 0.022 + (k + 3) * 0.004, 0.08, 15, 0); });
  for (const t of [-27, 0, 27]) {
    for (const o of [-13.2, -4.4, 4.4, 13.2]) put('cyl', W(C0 + o, t, y0 + (cap - 1.5 + foot) / 2), [1.7, cap - 1.5 - foot, 1.7], null, C.board, 0, 0.40, 0.14, -14);
    put('box', W(C0, t, y0 + cap - 0.75), [2, 1.5, 32], q0, C.board, 0, 0.50, 0.08, 12, 0);
  }
  for (const b of [-1, 1]) {
    const t1 = b * DECK, wide = across(0, t1, b * 72, 4), long = across(0, b * 68, b * 270);
    put('box', W(C0, b * (DECK + 0.9), y0 + soffit - 1.94), [2, 4.08, 37.8], q0, C.board, 0, 0.48, 0.1, -7, 0);
    bank(wide, 17.4, 0, 27, { t0: hour(t1), t1: hour(b * 72) }); bank(long, 8.5, 0, 27, { t0: hour(b * 68), t1: hour(b * 270) }); free(wide, 20);
    // the slope below the abutment, pitched with stone, and the quarter cones at its corners
    const y = level(DECK) - 0.16, e = 18.9, l = Math.hypot(1, SLOPE), row = (o, x, z, low = 0) => { const a = W(C0 + o, t1, y - low), f = W(C0 + o + x, t1 - b * z, y - low - 27 * SLOPE), h = Math.hypot(f[0] - a[0], f[2] - a[2]), n = [(f[0] - a[0]) / h * SLOPE / l, 1 / l, (f[2] - a[2]) / h * SLOPE / l]; return [[a, n, 0, 0], [f, n, 31, 0]]; };
    for (const a of [-1, 1]) {
      ribbons.quilt(Array.from({ length: 9 }, (_, i) => row(a * e, a * 27 * Math.cos(i / 8 * Math.PI / 2), 27 * Math.sin(i / 8 * Math.PI / 2))), 5, hour(t1));
      const [p, f] = row(a * e, 0, 27).map((v) => v[0]), n = norm([W(C0 - a, t1, 0)[0] - W(C0, t1, 0)[0], 0, W(C0 - a, t1, 0)[2] - W(C0, t1, 0)[2]]), low = (v) => [v[0], v[1] - 3.2, v[2]]; ribbons.quilt([[[p, n, 0, 0], [low(p), n, 3, 0]], [[f, n, 0, 30], [low(f), n, 3, 30]]], 8, hour(t1));
    }
    ribbons.quilt([row(-e, 0, 27, 3), row(e, 0, 27, 3)], 5, hour(t1));
    // on through the hills, in a cutting
    const arm = Array.from({ length: 27 }, (_, i) => W(C0, b * (270 + i * 6), y0 + climb(270 + i * 6))); arm.forEach((p) => clear(p, 16)); arms[b] = arm;
    ribbons.sweep(arm, 8.5, { style: 2, t0: -9, t1: -9, thick: 0.6 }); bank(arm, 8.5, 0, 6, { t0: -9, t1: -9 });
  }

  /* ---- lanes beside both roads ---- */
  /** A lane from its road's edge out: only its outer line is painted. in, out: metres to the right of the line of points. */
  const extra = (pts, inn, out, time) => { const o = typeof out === 'function' ? out : () => out, q = Math.sign(o(0) - inn), n = (i) => { const w = Math.abs(o(i) - inn); return inn + q * Math.max(0.1, w - 4.4); }; ribbons.loft(pts, [[inn, -0.05, 0, 1, -3.4], [n, -0.02, 0, 1, 0], [o, -0.02, 0, 1, 4.4, 1], [o, -0.02, q, 0, 4.4], [o, -0.6, q, 0, 4.4]], { style: 3, ...time }); };
  for (const a of [-1, 1]) {
    const p = across(a * SIDE, -TOP, TOP, 5), time = { t0: hour(-TOP), t1: hour(TOP) }; extra(p, a * 5.4, -a * 4.4, time);           // between the two loops, over the bridge
    for (const b of [-1, 1]) {
      const m = [...across(0, b * JOIN, b * 270, 4), ...arms[b].slice(1, 11)], t = { t0: hour(b * JOIN), t1: hour(b * 270) }, n = m.length - 1, w = (i) => lerp(18.1, 8.8, clamp((i / n - 0.16) / 0.84)), q = -a * b;      // and where the outer ramps come in
      extra(m, q * 7.6, (i) => q * w(i), t); bank(m, w, q, 14, t); steel(m, (i) => q * (w(i) + 0.55), t);
      steel(across(a * SIDE, b * (DECK + 1), b * TOP, 3), -a * b * 4.95, { t0: hour(b * DECK), t1: hour(b * TOP) });
      steel(across(0, b * 100, b * 222, 6), q * 9.1, { t0: hour(b * 100), t1: hour(b * 222) });
    }
  }
  const beside = (s0, s1, b) => {
    const n = Math.ceil((s1 - s0) / 6), ss = Array.from({ length: n + 1 }, (_, i) => lerp(s0, s1, i / n)), pts = ss.map((s) => W(s, 0, road(s))), time = { at: (i) => laid(ss[i]) }, d = (i) => Math.abs(ss[i] - C0);
    extra(pts, b * 15.6, (i) => b * lane(ss[i]), time);
    const l = Math.hypot(1, SLOPE), nn = [b * SLOPE / l, 1 / l], e = (i) => lane(ss[i]), y = (i) => -0.16 - 1.34 * smooth(END - 34, END, d(i));
    ribbons.loft(pts, [[(i) => b * (e(i) - 0.2), (i) => y(i) + 0.09, 0, 1, 18], [(i) => b * (e(i) + 1.5), y, 0, 1, 19, 1], [(i) => b * (e(i) + 1.5), y, ...nn, 30], [(i) => b * (e(i) + 15.5), (i) => y(i) - 14 * SLOPE, ...nn, 34]], { style: 9, v: C0, ...time });
  };
  for (const b of [-1, 1]) { beside(C0 - LOOP, C0 + LOOP, b); beside(C0 - END, C0 - OFF, b); beside(C0 + OFF, C0 + END, b); }

  /* ---- loops and outer ramps ---- */
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const t0 = 0.48 + 0.05 * (a + 1) + 0.05 * (b + 1), t1 = 0.84 + 0.05 * (a + 1), part = (p, i, j) => [p.slice(i, j + 1), { t0: lerp(t0, t1, i / (p.length - 1)), t1: lerp(t0, t1, j / (p.length - 1)) }], q = a * b;   // q: 1 if the inside of the loop lies to the right
    const N = 60, turn = Math.PI * 1.5, rise = (s, k) => lerp(road(s) + 0.01, level(TOP) - 0.02, smooth(0.10, 0.95, k)), loop = [];
    const round = (k, r) => { const w = -Math.PI / 2 - k * turn; return [C0 + a * (LOOP - Math.cos(w) * r), b * (TOP + Math.sin(w) * r)]; };       // from beside the main road, the long way round, to the cross road
    for (let i = 0; i <= N; i++) { const [s, t] = round(i / N, R); loop.push(W(s, t, rise(s, i / N))); }
    ribbons.sweep(loop, 4.4, { style: 3, t0, t1, thick: 0.6 }); free(loop, 7);
    { const [p, t] = part(loop, 0, N); bank(p, 4.4, q, 25, t); steel(p, q * 4.95, t); } { const [p, t] = part(loop, 6, N - 6); bank(p, 4.4, -q, 25, t); steel(p, -q * 4.95, t); }
    const edge = (k) => { const [s, t] = round(k, 50.3); return [s, t, rise(s, k)]; }, near = [], far = [];
    for (let i = 0; i <= 9; i++) { const k = i / 9 * 0.118, [s, t, y] = edge(k), [u, v, z] = edge(1 - k); near.push([W(s, b * 16.2, road(s)), W(s, t, y)]); far.push([W(C0 + a * 8.4, v, level(v) - 0.01), W(u, v, z)]); }
    nose(near, laid(C0 + a * (LOOP + 14))); nose(far, t1);

    const P = [[OFF, LANE], [190, LANE], [13.5, 173], [13.5, JOIN]], at = (k) => [0, 1].map((n) => (1 - k) ** 3 * P[0][n] + 3 * (1 - k) ** 2 * k * P[1][n] + 3 * (1 - k) * k * k * P[2][n] + k ** 3 * P[3][n]);
    const lift = (o, t, k) => lerp(road(C0 + a * o) + 0.01, level(Math.max(t, 232)) - 0.02, smooth(0.05, 0.9, k)), M = 48, ramp = [], open = [[], []];
    for (let i = 0; i <= M; i++) {
      const k = i / M, [o, t] = at(k), y = lift(o, t, k), [o1, t1] = at(Math.min(1, k + 0.01)), [o0, t2] = at(Math.max(0, k - 0.01)), l = Math.hypot(o1 - o0, t1 - t2), e = [o - (t1 - t2) / l * 4.5, t + (o1 - o0) / l * 4.5];        // e: its edge on the side of the bridge
      ramp.push(W(C0 + a * o, b * t, y));
      if (k < 0.5 && e[1] - 16.2 < 7.5) open[0].push([W(C0 + a * e[0], b * 16.2, road(C0 + a * e[0])), W(C0 + a * e[0], b * e[1], y)]); if (k > 0.5 && e[0] - 8.4 < 7.5) open[1].unshift([W(C0 + a * 8.4, b * e[1], level(e[1]) - 0.01), W(C0 + a * e[0], b * e[1], y)]);
    }
    const i0 = open[0].length - 1, i1 = M - open[1].length + 1;
    ribbons.sweep(ramp, 4.6, { style: 3, t0: 0.55, t1: 0.95, thick: 0.6 }); free(ramp, 7);
    const time = (i, j) => ({ t0: lerp(0.55, 0.95, i / M), t1: lerp(0.55, 0.95, j / M) });
    bank(ramp, 4.6, -q, 14, time(0, M)); steel(ramp, -q * 5.15, time(0, M)); bank(ramp.slice(i0, i1 + 1), 4.6, q, 14, time(i0, i1)); steel(ramp.slice(i0, i1 + 1), q * 5.15, time(i0, i1));
    nose(open[0], laid(C0 + a * 250)); nose(open[1], 0.95);
  }
}
