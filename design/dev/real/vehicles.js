/* What moves, seen from near: cars, lorries, coaches, the train, and the machines and people that lay the road.
   z runs forward, y up, x to the side; metres. The ground is y = 0. */
import { TAU, norm, cross, sub, add, mul, dot, len, lerp, clamp, mod, smooth } from './math.js';

/* What a surface is made of. The numbers are read by the shader. */
const PAINT = 0, GLASS = 1, LAMP = 2, TAIL = 3, GREY = 4, WINDOW = 5, BLACK = 6, CANVAS = 7, YELLOW = 8, VEST = 9, GREEN = 10, METAL = 11, ROPE = 12, STEEL = 13, TAPE = 14, SKIN = 15, NAVY = 16, WHITE = 17, AMBER = 18, STONE = 19, RIBBED = 20;

function mesh() {
  const v = [], ix = [], at = () => v.length / 7, put = (p, n, m) => { v.push(p[0], p[1], p[2], n[0], n[1], n[2], m); return at() - 1; };
  const o = {
    /** A flat polygon that faces `out`. */
    pane(pts, m, out) {
      let n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))); if (out && dot(n, out) < 0) n = mul(n, -1);
      const k = at(); for (const p of pts) put(p, n, m);
      for (let i = 1; i < pts.length - 1; i++) ix.push(k, k + i, k + i + 1);
      return o;
    },
    /** A window or panel with rounded corners: four corners going round. */
    glazed(c, m, out, r = 0.08) {
      const pts = [];
      for (let i = 0; i < 4; i++) { const p = c[i], a = norm(sub(c[(i + 3) % 4], p)), b = norm(sub(c[(i + 1) % 4], p)); pts.push(add(p, mul(a, r)), add(p, mul(add(a, b), r * 0.3)), add(p, mul(b, r))); }
      return o.pane(pts, m, out);
    },
    /** A smooth surface through rows of points. mat(i, j) names each patch; null leaves it open. */
    skin(P, mat, { ring = true, heart } = {}) {
      const R = P.length, C = P[0].length, seen = new Map(), N = [], pt = (i, j) => P[clamp(i, 0, R - 1)][ring ? mod(j, C) : clamp(j, 0, C - 1)];
      for (let i = 0; i < R; i++) {
        const ys = P[i].map((p) => p[1]), xs = P[i].map((p) => p[0]), c = heart ? heart(i) : [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, P[i][0][2]];
        for (let j = 0; j < C; j++) {
          let a, b, s = 1; do a = sub(pt(i + s, j), pt(i - s, j)); while (len(a) < 1e-4 && ++s < 4);
          s = 1; do b = sub(pt(i, j + s), pt(i, j - s)); while (len(b) < 1e-4 && ++s < 4);
          let n = cross(a, b); const away = sub(P[i][j], c); n = len(n) < 1e-9 ? norm(len(away) < 1e-6 ? [0, 1, 0] : away) : norm(n);
          N.push(dot(n, away) < 0 ? mul(n, -1) : n);
        }
      }
      const id = (i, j, m) => { const k = (i * C + j) * 32 + m; if (!seen.has(k)) seen.set(k, put(P[i][j], N[i * C + j], m)); return seen.get(k); };
      for (let i = 0; i < R - 1; i++) for (let j = 0; j < (ring ? C : C - 1); j++) {
        const m = typeof mat === 'function' ? mat(i, j) : mat; if (m == null) continue;
        const J = ring ? (j + 1) % C : j + 1, a = id(i, j, m), b = id(i + 1, j, m), c = id(i + 1, J, m), d = id(i, J, m); ix.push(a, b, c, a, c, d);
      }
      return o;
    },
    /** A box with its edges rounded off; warp bends its corners. */
    box(x, y, z, w, h, d, m, r = 0.03, warp) {
      const H = [w / 2, h / 2, d / 2], c = [x, y + h / 2, z], q = Math.min(r, H[0] * 0.98, H[1] * 0.98, H[2] * 0.98), signs = [];
      for (const a of [-1, 1]) for (const b of [-1, 1]) for (const e of [-1, 1]) signs.push([a, b, e]);
      const pos = (s, ax) => { const p = [0, 1, 2].map((i) => c[i] + s[i] * (H[i] - (i === ax ? 0 : q))); return warp ? warp(p) : p; };
      const quad = (ax, sg) => { const [a, b] = [(ax + 1) % 3, (ax + 2) % 3]; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const s = [0, 0, 0]; s[ax] = sg; s[a] = i; s[b] = j; return s; }); };
      const facing = {}, id = {}, key = (s, ax) => s.join() + ax;
      for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) { const p = quad(ax, sg).map((s) => pos(s, ax)), out = [0, 0, 0]; out[ax] = sg; let n = norm(cross(sub(p[1], p[0]), sub(p[3], p[0]))); if (dot(n, out) < 0) n = mul(n, -1); facing[ax + ',' + sg] = n; }
      for (const s of signs) for (let ax = 0; ax < 3; ax++) id[key(s, ax)] = put(pos(s, ax), facing[ax + ',' + s[ax]], m);
      for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) { const k = quad(ax, sg).map((s) => id[key(s, ax)]); ix.push(k[0], k[1], k[2], k[0], k[2], k[3]); }
      for (let ax = 0; ax < 3; ax++) { const a = (ax + 1) % 3, b = (ax + 2) % 3; for (const i of [-1, 1]) for (const j of [-1, 1]) { const s0 = [0, 0, 0], s1 = [0, 0, 0]; s0[ax] = -1; s1[ax] = 1; s0[a] = s1[a] = i; s0[b] = s1[b] = j; const k = [id[key(s0, a)], id[key(s1, a)], id[key(s1, b)], id[key(s0, b)]]; ix.push(k[0], k[1], k[2], k[0], k[2], k[3]); } }
      for (const s of signs) ix.push(id[key(s, 0)], id[key(s, 1)], id[key(s, 2)]);
      return o;
    },
    /** A round bar along a path; its thickness may change on the way. */
    tube(path, r, m, n = 8) {
      const rows = path.map((p, i) => {
        const d = norm(sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)])), u = norm(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), w = cross(d, u), k = Array.isArray(r) ? r[i] : r;
        return Array.from({ length: n }, (_, j) => add(p, add(mul(u, Math.cos(j / n * TAU) * k), mul(w, Math.sin(j / n * TAU) * k))));
      });
      o.skin(rows, m, { heart: (i) => path[i] });
      return o.pane(rows[0], m, sub(path[0], path[1])).pane(rows[rows.length - 1], m, sub(path[path.length - 1], path[path.length - 2]));
    },
    /** A square bar between two points. */
    beam(a, b, w, m, h = w) {
      const d = norm(sub(b, a)), u = norm(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), k = cross(d, u), c = (p, i, j) => add(p, add(mul(u, i * w / 2), mul(k, j * h / 2)));
      for (const [i, j, I, J, out] of [[-1, -1, 1, -1, mul(k, -1)], [1, -1, 1, 1, u], [1, 1, -1, 1, k], [-1, 1, -1, -1, mul(u, -1)]]) o.pane([c(a, i, j), c(b, i, j), c(b, I, J), c(a, I, J)], m, out);
      return o;
    },
    /** Part of a ball, from the top down. */
    ball(c, r, m, to = 1, n = 10, rows = 6) {
      const P = Array.from({ length: rows + 1 }, (_, i) => { const a = i / rows * to * Math.PI; return Array.from({ length: n }, (_, j) => [c[0] + Math.sin(a) * Math.cos(j / n * TAU) * r[0], c[1] + Math.cos(a) * r[1], c[2] + Math.sin(a) * Math.sin(j / n * TAU) * r[2]]); });
      return o.skin(P, m, { heart: () => c });
    },
    /** A tyre on its rim, turned about the axle. */
    wheel(x, y, z, r, w, { rim = 0.62, spokes = 5, dish = METAL, n = 20 } = {}) {
      const s = Math.sign(x) || 1, prof = [[0.30, 0.01], [0.30, 0.17], [0.12, 0.24], [0.20, rim * 0.9], [0.44, rim], [0.50, rim + 0.1], [0.49, 0.92], [0.40, 1], [-0.40, 1], [-0.5, 0.92], [-0.5, 0.3]];
      const P = prof.map(([a, b]) => Array.from({ length: n }, (_, j) => [x + s * a * w, y + Math.sin(j / n * TAU) * b * r, z + Math.cos(j / n * TAU) * b * r]));
      return o.skin(P, (i, j) => (i < 2 ? STEEL : i === 2 ? (j * spokes / n % 1 < 0.5 ? dish : BLACK) : i === 3 ? dish : BLACK), { heart: () => [x, y, z] });
    },
    /** A polygon drawn from the side, points [z, y], pushed out to a width. */
    slab(pts, x, w, m, edge = m) {
      const a = pts.map(([z, y]) => [x - w / 2, y, z]), b = pts.map(([z, y]) => [x + w / 2, y, z]), c = [x, pts.reduce((q, p) => q + p[1], 0) / pts.length, pts.reduce((q, p) => q + p[0], 0) / pts.length];
      o.pane(a, m, [-1, 0, 0]).pane(b, m, [1, 0, 0]);
      for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; o.pane([a[i], a[j], b[j], b[i]], edge, sub(mul(add(a[i], b[j]), 0.5), c)); }
      return o;
    },
    done: () => ({ v: new Float32Array(v), ix: new Uint16Array(ix) }),
  };
  return o;
}
const both = (f) => { f(-1); f(1); };
/** A curve through points [x, y] that never overshoots. */
const curve = (p) => {
  const g = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0])), d = p.map((_, i) => (i === 0 ? g[0] : i === p.length - 1 ? g[i - 1] : g[i - 1] * g[i] <= 0 ? 0 : 2 * g[i - 1] * g[i] / (g[i - 1] + g[i])));
  return (x) => { let i = 0; while (i < p.length - 2 && x > p[i + 1][0]) i++; const h = p[i + 1][0] - p[i][0], t = clamp((x - p[i][0]) / h), a = t * t * t, b = t * t; return (2 * a - 3 * b + 1) * p[i][1] + (a - 2 * b + t) * h * d[i] + (3 * b - 2 * a) * p[i + 1][1] + (a - b) * h * d[i + 1]; };
};

/* ---- cars: one skin drawn over the profiles of the roof, the waistline and the plan ---- */
function auto({ top, belt, wide, floor, roof, screen, back, doors, wheels, r, rails, clad }) {
  const m = mesh(), T = curve(top), B = curve(belt), W = curve(wide), z0 = top[0][0], z1 = top[top.length - 1][0], gap = 0.016;
  const zs = [...new Set([...top.map((p) => p[0]), ...screen, ...back, ...doors.flatMap((d) => [d, d + gap]), z0 + 0.02, z0 + 0.07, z0 + 0.17, z0 + 0.34, z1 - 0.02, z1 - 0.07, z1 - 0.16, z1 - 0.40, z1 - 0.62])].sort((a, b) => a - b).filter((z, i, l) => !i || z - l[i - 1] > 0.006);
  for (let i = 0; i < zs.length - 1; i++) if (zs[i + 1] - zs[i] > 0.36) zs.splice(i + 1, 0, (zs[i] + zs[i + 1]) / 2);
  const rows = zs.map((z) => {
    const w = W(z), t = T(z), y0 = floor + 0.10 * smooth(0.45, 0, Math.min(z - z0, z1 - z)), b = Math.min(B(z), t - 0.05), h = t - b, g = smooth(0.05, 0.42, h), top2 = lerp(w - 0.10, roof, g), up = (k) => b + h * k;
    const half = [[0, y0], [w - 0.14, y0], [w - 0.03, y0 + 0.05], [w - 0.008, y0 + 0.15], [w, lerp(y0, b, 0.52)], [w - 0.004, lerp(y0, b, 0.74)], [w - 0.03, b - 0.05], [w - 0.055, b], [lerp(w - 0.07, top2 + 0.02, 0.52), up(0.46)], [top2 + 0.02, up(0.87)], [top2 - 0.015, up(0.95)], [top2 - 0.10, up(0.99)], [top2 * 0.45, up(1) + 0.008], [0, up(1) + 0.012]].map(([x, y]) => [x, y, z]);
    return [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y, z])];
  });
  const n = 14, C = rows[0].length, last = doors.length - 1;
  m.skin(rows, (i, j) => {
    const q = Math.min(j, C - 1 - j), z = (zs[i] + zs[i + 1]) / 2, door = doors.some((d) => z > d && z < d + gap);           // q: the patch, counted from the floor to the roof
    if (q < 3) return BLACK;
    if (clad && q === 3 && (z < z0 + 0.5 || z > z1 - 0.5)) return BLACK;
    if (q < 7) return door ? BLACK : q >= 5 && z > z1 - 0.40 && z < z1 - 0.03 ? LAMP : q >= 4 && z < z0 + 0.24 && z > z0 + 0.015 ? TAIL : PAINT;
    if (q < 9) return z > doors[0] - 0.12 && z < screen[1] - 0.22 ? (z > doors[1] - 0.05 && z < doors[1] + 0.07 ? BLACK : GLASS) : PAINT;
    if (q < 11) return PAINT;
    if (z > screen[0] && z < screen[1]) return GLASS;
    if (z > back[0] && z < back[1]) return GLASS;
    return z > z1 - 0.10 && q > 11 ? BLACK : PAINT;
  });
  const face = (row, out) => m.pane(row, PAINT, out);
  face(rows[0], [0, 0, -1]); face(rows[rows.length - 1], [0, 0, 1]);
  const yb = B(z0), wb = W(z0);
  both((s) => { m.box(s * (wb - 0.17), yb - 0.24, z0 - 0.004, 0.28, 0.17, 0.03, TAIL, 0.02); m.box(s * (W(screen[1] - 0.3) + 0.09), B(screen[1] - 0.3) + 0.02, screen[1] - 0.32, 0.20, 0.13, 0.10, PAINT, 0.045); });
  m.box(0, floor + 0.10, z0 - 0.01, wb * 1.7, 0.18, 0.05, BLACK, 0.02).box(0, yb - 0.24, z0 - 0.012, 0.50, 0.12, 0.02, WHITE, 0.01).box(0, floor + 0.12, z1 - 0.01, W(z1) * 1.7, 0.16, 0.05, BLACK, 0.02).box(0, floor + 0.20, z1 + 0.012, 0.46, 0.11, 0.02, WHITE, 0.01);
  for (const z of wheels) both((s) => {
    const x = W(z), arc = Array.from({ length: 20 }, (_, i) => [s * (x + 0.004), r + Math.sin(i / 20 * TAU) * r * 1.20, z + Math.cos(i / 20 * TAU) * r * 1.20]);
    m.pane(arc, BLACK, [s, 0, 0]).wheel(s * (x - 0.075), r, z, r, 0.20);
  });
  if (rails) both((s) => m.tube([[s * (roof - 0.05), T(doors[0]) + 0.01, doors[0] - 0.3], [s * (roof - 0.05), T(0) + 0.06, doors[0] - 0.1], [s * (roof - 0.05), T(0) + 0.06, screen[0] - 0.3], [s * (roof - 0.05), T(screen[0]) + 0.02, screen[0] - 0.1]], 0.02, METAL, 6));
  return m.done();
}
export const car = auto({
  top: [[-1.93, 0.92], [-1.90, 1.00], [-1.80, 1.07], [-1.45, 1.42], [-1.28, 1.49], [-0.6, 1.53], [0, 1.52], [0.28, 1.47], [1.04, 0.99], [1.40, 0.92], [1.72, 0.82], [1.87, 0.70], [1.93, 0.60]],
  belt: [[-1.93, 0.88], [-1.2, 0.97], [0, 0.93], [1.04, 0.89], [1.93, 0.58]], wide: [[-1.93, 0.72], [-1.86, 0.79], [-1.6, 0.84], [-0.6, 0.86], [0.9, 0.855], [1.5, 0.83], [1.78, 0.76], [1.90, 0.66], [1.93, 0.60]],
  floor: 0.19, roof: 0.60, screen: [0.30, 1.00], back: [-1.76, -1.36], doors: [-1.06, -0.16, 0.78], wheels: [-1.22, 1.24], r: 0.30 });
export const sedan = auto({
  top: [[-2.22, 0.84], [-2.18, 0.96], [-2.06, 1.02], [-1.60, 1.06], [-1.48, 1.09], [-0.95, 1.39], [-0.70, 1.45], [-0.2, 1.48], [0.15, 1.465], [0.36, 1.42], [1.10, 1.00], [1.6, 0.92], [2.0, 0.81], [2.15, 0.70], [2.22, 0.58]],
  belt: [[-2.22, 0.80], [-1.5, 0.98], [0, 0.94], [1.1, 0.90], [2.22, 0.56]], wide: [[-2.22, 0.74], [-2.12, 0.81], [-1.8, 0.86], [0, 0.875], [1.5, 0.855], [1.95, 0.80], [2.14, 0.70], [2.22, 0.60]],
  floor: 0.19, roof: 0.60, screen: [0.38, 1.06], back: [-1.44, -0.92], doors: [-1.05, -0.20, 0.80], wheels: [-1.32, 1.38], r: 0.31 });
export const suv = auto({
  top: [[-2.17, 1.02], [-2.14, 1.14], [-2.05, 1.22], [-1.86, 1.60], [-1.70, 1.67], [-0.6, 1.72], [0.1, 1.70], [0.34, 1.65], [1.00, 1.16], [1.5, 1.09], [1.94, 1.01], [2.10, 0.88], [2.17, 0.74]],
  belt: [[-2.17, 0.98], [-1.0, 1.06], [0, 1.03], [1.0, 1.02], [2.17, 0.72]], wide: [[-2.17, 0.78], [-2.07, 0.86], [-1.7, 0.905], [0, 0.92], [1.5, 0.905], [1.95, 0.86], [2.12, 0.77], [2.17, 0.69]],
  floor: 0.30, roof: 0.66, screen: [0.36, 0.98], back: [-2.02, -1.80], doors: [-1.10, -0.18, 0.76], wheels: [-1.34, 1.38], r: 0.36, rails: true, clad: true });

/* ---- heavy vehicles ---- */
/** A flat-nosed cab whose front stands at z. */
function cab(m, z, paint, W = 2.42, H = 2.92) {
  const lean = (p) => [p[0] * (1 - 0.035 * smooth(1.8, H, p[1])), p[1], p[2] - (p[2] > z - 0.7 ? 0.24 * smooth(1.8, H, p[1]) ** 1.3 : 0)], X = W / 2;
  m.box(0, 0.80, z - 0.95, W, 1.08, 1.90, paint, 0.09).box(0, 1.86, z - 0.95, W, H - 1.86, 1.90, paint, 0.12, lean);
  m.glazed([[-X + 0.16, 1.92, z - 0.012], [X - 0.16, 1.92, z - 0.012], [X - 0.22, 2.62, z - 0.158], [-X + 0.22, 2.62, z - 0.158]], GLASS, [0, 0.2, 1], 0.10);
  m.box(0, 2.66, z + 0.02, W * 0.86, 0.10, 0.34, BLACK, 0.03);                                                       // sun visor
  m.box(0, 1.12, z + 0.006, W * 0.62, 0.52, 0.05, BLACK, 0.03); for (const y of [1.20, 1.34, 1.48]) m.box(0, y, z + 0.03, W * 0.56, 0.05, 0.03, METAL, 0.01);
  m.box(0, 0.46, z - 0.02, W * 1.0, 0.42, 0.34, GREY, 0.07).box(0, 0.50, z + 0.155, 0.52, 0.13, 0.02, WHITE, 0.01);
  both((s) => {
    m.box(s * (X - 0.30), 0.60, z + 0.135, 0.36, 0.18, 0.05, LAMP, 0.03).box(s * (X - 0.06), 0.62, z + 0.10, 0.09, 0.14, 0.10, AMBER, 0.03).box(s * 0.55, 2.90, z - 0.36, 0.14, 0.07, 0.08, AMBER, 0.02);
    m.glazed([[s * (X + 0.004), 1.94, z - 0.36], [s * (X + 0.004), 1.94, z - 1.22], [s * (X - 0.030), 2.60, z - 1.22], [s * (X - 0.030), 2.60, z - 0.48]], GLASS, [s, 0, 0], 0.07);
    m.box(s * (X + 0.003), 0.92, z - 0.27, 0.012, 1.8, 0.018, BLACK, 0.002).box(s * (X + 0.003), 0.92, z - 1.30, 0.012, 1.8, 0.018, BLACK, 0.002).box(s * (X + 0.012), 1.74, z - 1.12, 0.03, 0.05, 0.18, BLACK, 0.01);
    m.tube([[s * (X - 0.05), 2.46, z - 0.16], [s * (X + 0.20), 2.44, z + 0.10]], 0.016, BLACK, 5).box(s * (X + 0.22), 1.94, z + 0.10, 0.20, 0.44, 0.08, BLACK, 0.03).box(s * (X - 0.01), 0.52, z - 0.80, 0.10, 0.10, 0.50, STEEL, 0.02);
  });
  return m;
}
const axle = (m, z, X, r, w, twin) => both((s) => { m.wheel(s * (X - w / 2), r, z, r, w, { rim: 0.56, spokes: 8, dish: GREY, n: 22 }); if (twin) m.wheel(s * (X - w * 1.62), r, z, r, w, { rim: 0.56, spokes: 8, dish: GREY, n: 14 }); });
function chassis(m, a, b, y = 0.86) { both((s) => m.box(s * 0.42, y, (a + b) / 2, 0.10, 0.26, b - a, BLACK, 0.01)); m.box(0, y + 0.04, (a + b) / 2, 0.9, 0.12, b - a, BLACK, 0.01); return m; }
const rear = (m, z, X, y = 0.62) => { m.box(0, y - 0.10, z + 0.06, X * 1.9, 0.14, 0.10, WHITE, 0.02); both((s) => { m.box(s * (X - 0.24), y + 0.16, z, 0.34, 0.15, 0.06, TAIL, 0.02).box(s * (X - 0.50), y + 0.16, z, 0.14, 0.15, 0.06, AMBER, 0.02).box(s * (X - 0.28), 0.22, z + 0.55, 0.50, 0.46, 0.02, BLACK, 0.01); }); return m.box(0, y + 0.13, z - 0.005, 0.50, 0.16, 0.03, WHITE, 0.01); };
/* a goods lorry: slatted steel sides between posts, canvas roped over the load */
export const lorry = (() => {
  const m = cab(mesh(), 4.95, PAINT), a = -4.55, b = 2.72, X = 1.23, posts = 11;
  chassis(m, -4.4, 4.2);
  m.box(0, 1.14, (a + b) / 2, 2.44, 0.16, b - a, BLACK, 0.02).box(0, 1.30, (a + b) / 2, 2.36, 1.32, b - a - 0.04, PAINT, 0.03);
  for (let i = 0; i <= posts; i++) { const z = lerp(a + 0.05, b - 0.05, i / posts); both((s) => m.box(s * X, 1.16, z, 0.07, 1.50, 0.09, i % 11 ? GREY : PAINT, 0.012)); }
  for (const y of [1.30, 1.74, 2.18, 2.58]) both((s) => m.box(s * (X - 0.005), y, (a + b) / 2, 0.05, 0.07, b - a, GREY, 0.012));
  for (const x of [-0.8, -0.27, 0.27, 0.8]) m.box(x, 1.24, a - 0.01, 0.07, 1.40, 0.06, GREY, 0.012);
  m.box(0, 2.58, a, 2.44, 0.08, 0.07, GREY, 0.012).box(0, 1.24, a, 2.44, 0.08, 0.07, GREY, 0.012);
  const rows = Array.from({ length: 23 }, (_, i) => { const z = lerp(a + 0.05, b - 0.02, i / 22), sag = i % 2 ? 0.035 : 0, end = smooth(0, 2.4, Math.min(i, 22 - i)); return Array.from({ length: 11 }, (_, j) => { const q = (j / 10 - 0.5) * 2; return [q * (1.25 - 0.02 * end), 2.44 + (0.12 + 0.52 * end) * (1 - Math.abs(q) ** 2.4) - sag * (1 - q * q), z]; }); });
  m.skin(rows, CANVAS, { ring: false, heart: (i) => [0, 1.6, rows[i][0][2]] });
  for (let i = 1; i < 6; i++) { const z = lerp(a, b, i / 6); m.tube(Array.from({ length: 9 }, (_, j) => { const q = (j / 8 - 0.5) * 2; return [q * 1.262, 2.46 + 0.63 * (1 - Math.abs(q) ** 2.4), z]; }), 0.014, GREY, 4); }
  axle(m, 3.72, 1.20, 0.51, 0.29); axle(m, -1.75, 1.21, 0.51, 0.27, true); axle(m, -3.08, 1.21, 0.51, 0.27, true);
  m.box(-0.98, 0.62, 1.1, 0.46, 0.46, 1.1, METAL, 0.10).box(0.98, 0.66, 1.3, 0.42, 0.40, 0.6, BLACK, 0.04); both((s) => m.beam([s * 1.18, 0.72, -0.9], [s * 1.18, 0.72, 2.3], 0.05, GREY).beam([s * 1.18, 0.98, -0.9], [s * 1.18, 0.98, 2.3], 0.05, GREY));
  return rear(m, a - 0.03, X).done();
})();
/* a tractor pulling a container */
export const boxer = (() => {
  const m = cab(mesh(), 6.6, WHITE), a = -6.2, b = 4.0, X = 1.22;
  chassis(m, -6.1, 5.7, 0.92); m.box(0, 1.28, (a + b) / 2, 2.44, 0.16, b - a, BLACK, 0.02);
  m.box(0, 1.44, (a + b) / 2, 2.40, 2.56, b - a - 0.05, RIBBED, 0.02);
  for (const z of [a, b]) { both((s) => m.box(s * (X - 0.06), 1.42, z, 0.15, 2.62, 0.15, PAINT, 0.015)); for (const y of [1.42, 3.92]) m.box(0, y, z, 2.44, 0.14, 0.14, PAINT, 0.015); }
  both((s) => { for (const y of [1.42, 3.93]) m.box(s * (X - 0.05), y, (a + b) / 2, 0.12, 0.12, b - a, PAINT, 0.015); for (const x of [0.28, 0.86]) m.tube([[s * x, 1.5, a - 0.09], [s * x, 3.95, a - 0.09]], 0.022, METAL, 6); });
  m.box(0, 1.5, a - 0.06, 0.03, 2.4, 0.03, BLACK, 0.004);
  axle(m, 5.35, 1.20, 0.51, 0.29); axle(m, 2.6, 1.21, 0.51, 0.27, true); for (const z of [-2.6, -3.9, -5.2]) axle(m, z, 1.21, 0.49, 0.27, true);
  m.box(-0.95, 0.62, 4.1, 0.46, 0.46, 0.9, METAL, 0.10); both((s) => m.beam([s * 1.18, 0.74, -1.6], [s * 1.18, 0.74, 1.6], 0.05, GREY).beam([s * 1.18, 1.0, -1.6], [s * 1.18, 1.0, 1.6], 0.05, GREY).box(s * 0.9, 0.86, 0.7, 0.10, 0.5, 0.10, STEEL, 0.02));
  return rear(m, a - 0.1, X).done();
})();
/** A long body with rounded shoulders: rows of a ring that closes in towards the ends. */
function hull(m, stations, mat) {
  const rows = stations.map(([z, w, y0, y1, r]) => { const half = [[0, y0], [w - 0.10, y0], [w - 0.02, y0 + 0.07], [w, y0 + 0.22], [w, lerp(y0, y1, 0.32)], [w, lerp(y0, y1, 0.42)], [w - 0.012, lerp(y0, y1, 0.60)], [w - 0.03, lerp(y0, y1, 0.78)], [w - 0.05, y1 - r], [w - 0.05 - r * 0.30, y1 - r * 0.30], [w - 0.05 - r, y1], [w * 0.4, y1 + 0.03], [0, y1 + 0.04]].map(([x, y]) => [x, y, z]); return [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y, z])]; });
  const C = rows[0].length; m.skin(rows, (i, j) => mat((stations[i][0] + stations[i + 1][0]) / 2, Math.min(j, C - 1 - j)));
  m.pane(rows[0], mat(-99, 4), [0, 0, -1]).pane(rows[rows.length - 1], mat(99, 4), [0, 0, 1]);
  return m;
}
/* a long-distance coach */
export const bus = (() => {
  const m = mesh(), st = [[-5.62, 1.08, 0.62, 3.02, 0.26], [-5.58, 1.18, 0.52, 3.16, 0.26], [-5.46, 1.255, 0.44, 3.26, 0.26]], bays = 8, z0 = -5.0, z1 = 4.55;
  for (let i = 0; i < bays; i++) { const z = lerp(z0, z1, i / bays); st.push([z, 1.27, 0.40, 3.30, 0.26], [z + 0.10, 1.27, 0.40, 3.30, 0.26]); }
  st.push([z1, 1.27, 0.40, 3.30, 0.26], [5.10, 1.26, 0.40, 3.28, 0.26], [5.36, 1.22, 0.42, 3.22, 0.26], [5.50, 1.12, 0.48, 3.10, 0.26], [5.55, 1.02, 0.56, 2.98, 0.26]);
  hull(m, st, (z, q) => (q < 2 ? BLACK : (q === 5 || q === 6 || q === 7) && z > z0 - 0.2 && z < 5.30 ? ((z - z0) / ((z1 - z0) / bays) % 1 < 0.105 / ((z1 - z0) / bays) && z < z1 ? BLACK : WINDOW) : q === 4 ? PAINT : PAINT));
  m.glazed([[-1.10, 1.30, 5.585], [1.10, 1.30, 5.585], [1.02, 2.86, 5.565], [-1.02, 2.86, 5.565]], GLASS, [0, 0, 1], 0.16).glazed([[-0.98, 1.80, -5.63], [0.98, 1.80, -5.63], [0.94, 2.70, -5.63], [-0.94, 2.70, -5.63]], GLASS, [0, 0, -1], 0.12);
  m.box(0, 3.30, -1.6, 1.8, 0.20, 3.0, GREY, 0.08).box(0, 0.50, 5.55, 2.0, 0.34, 0.08, BLACK, 0.03).box(0, 0.58, 5.60, 0.5, 0.12, 0.02, WHITE, 0.01).box(0, 0.85, -5.63, 0.5, 0.12, 0.02, WHITE, 0.01);
  both((s) => { m.box(s * 0.80, 0.86, 5.545, 0.36, 0.18, 0.06, LAMP, 0.04).box(s * 0.92, 1.05, -5.61, 0.20, 0.42, 0.05, TAIL, 0.03).tube([[s * 1.15, 2.9, 5.35], [s * 1.36, 2.7, 5.75], [s * 1.36, 2.5, 5.78]], 0.02, BLACK, 5).box(s * 1.37, 2.06, 5.78, 0.18, 0.46, 0.08, BLACK, 0.03); });
  for (const z of [3.35, -3.05]) both((s) => m.pane(Array.from({ length: 20 }, (_, i) => [s * 1.274, 0.50 + Math.sin(i / 20 * TAU) * 0.62, z + Math.cos(i / 20 * TAU) * 0.62]), BLACK, [s, 0, 0]));
  axle(m, 3.35, 1.285, 0.49, 0.29); axle(m, -3.05, 1.285, 0.49, 0.28, true);
  return m.done();
})();
/* a tipper with a heap of material */
export const tipper = (() => {
  const m = cab(mesh(), 4.2, YELLOW), X = 1.24; chassis(m, -4.2, 3.4);
  const side = [[-4.5, 2.75], [-4.1, 1.22], [1.75, 1.22], [2.02, 1.42], [2.10, 2.86]];
  both((s) => { m.slab(side, s * (X - 0.03), 0.06, YELLOW); for (let i = 0; i < 8; i++) { const z = lerp(-3.85, 1.65, i / 7); m.box(s * (X + 0.03), 1.26, z, 0.08, 1.44, 0.10, YELLOW, 0.015); } m.box(s * (X + 0.02), 2.70, -1.2, 0.12, 0.12, 6.6, YELLOW, 0.02); });
  m.slab([[-4.5, 2.75], [-4.1, 1.22], [-4.04, 1.22], [-4.44, 2.75]], 0, 2.42, YELLOW).slab([[1.96, 1.42], [2.04, 3.02], [2.12, 3.02], [2.04, 1.42]], 0, 2.42, YELLOW).slab([[2.0, 3.0], [2.0, 3.08], [3.0, 3.10], [3.0, 3.02]], 0, 2.30, YELLOW).box(0, 1.10, -1.2, 2.3, 0.14, 5.9, BLACK, 0.02);
  const rows = Array.from({ length: 13 }, (_, i) => { const u = i / 12, z = lerp(-4.2, 1.95, u); return Array.from({ length: 9 }, (_, j) => { const q = (j / 8 - 0.5) * 2; return [q * 1.17, 2.46 + 0.62 * Math.sin(u * Math.PI) ** 0.7 * (1 - q * q) + 0.05 * Math.sin(i * 5.1 + j * 3.7), z]; }); });
  m.skin(rows, STONE, { ring: false, heart: (i) => [0, 1, rows[i][0][2]] });
  axle(m, 2.95, 1.20, 0.54, 0.30); axle(m, -1.9, 1.21, 0.54, 0.28, true); axle(m, -3.25, 1.21, 0.54, 0.28, true); m.box(-0.98, 0.66, 0.6, 0.44, 0.44, 1.0, METAL, 0.09);
  return rear(m, -4.36, X).done();
})();

/* ---- the train ---- */
const bogie = (m, z) => { both((s) => { m.box(s * 1.02, 0.46, z, 0.16, 0.34, 3.3, BLACK, 0.04); for (const d of [-1.3, 1.3]) m.wheel(s * 0.86, 0.46, z + d, 0.46, 0.14, { rim: 0.86, spokes: 1, dish: STEEL, n: 18 }).box(s * 1.08, 0.34, z + d, 0.16, 0.26, 0.34, STEEL, 0.05); }); return m.box(0, 0.42, z, 1.9, 0.26, 0.5, BLACK, 0.03); };
export const coach = (() => {
  const m = mesh(), st = [[-11.22, 1.44, 1.06, 3.92, 0.4]], n = 9, z0 = -8.4, z1 = 8.4;
  st.push([-11.14, 1.54, 1.00, 4.0, 0.42], [-10.1, 1.56, 1.0, 4.02, 0.42], [-9.2, 1.56, 1.0, 4.02, 0.42]);
  for (let i = 0; i < n; i++) { const z = lerp(z0, z1, i / n); st.push([z, 1.56, 1.0, 4.02, 0.42], [z + 0.32, 1.56, 1.0, 4.02, 0.42]); } st.push([z1, 1.56, 1.0, 4.02, 0.42], [9.2, 1.56, 1.0, 4.02, 0.42], [10.1, 1.56, 1.0, 4.02, 0.42], [11.14, 1.54, 1.0, 4.0, 0.42], [11.22, 1.44, 1.06, 3.92, 0.4]);
  hull(m, st, (z, q) => (Math.abs(z) > 90 ? BLACK : q < 2 ? BLACK : q === 3 ? WHITE : q >= 5 && q <= 6 && Math.abs(z) < 8.4 ? ((z - z0) / ((z1 - z0) / n) % 1 < 0.33 / ((z1 - z0) / n) ? PAINT : WINDOW) : q >= 3 && q <= 7 && Math.abs(z) > 9.2 && Math.abs(z) < 10.1 ? WHITE : q > 8 ? GREY : PAINT));
  both((s) => { for (const z of [-9.65, 9.65]) m.box(s * 1.555, 2.2, z, 0.02, 0.86, 0.42, GLASS, 0.004); m.box(0, 4.02, s * 5.6, 1.7, 0.24, 3.4, GREY, 0.09); });
  m.box(0, 0.62, 0, 2.5, 0.4, 7.2, BLACK, 0.05); bogie(m, -7.6); bogie(m, 7.6); m.box(0, 1.2, -11.45, 1.2, 2.3, 0.42, BLACK, 0.05);
  return m.done();
})();
export const engine = (() => {
  const m = mesh(), st = [[-11.0, 1.46, 1.06, 3.92, 0.4], [-10.9, 1.55, 1.0, 4.02, 0.42]], n = 7, z0 = -8.6, z1 = 3.6;
  for (let i = 0; i < n; i++) { const z = lerp(z0, z1, i / n); st.push([z, 1.56, 1.0, 4.02, 0.42], [z + 0.32, 1.56, 1.0, 4.02, 0.42]); }
  st.push([z1, 1.56, 1.0, 4.02, 0.42], [5.0, 1.56, 0.98, 4.02, 0.44], [6.2, 1.55, 0.94, 3.94, 0.50], [7.0, 1.53, 0.88, 3.74, 0.60], [7.8, 1.49, 0.80, 3.36, 0.66], [8.6, 1.42, 0.72, 2.84, 0.70], [9.3, 1.31, 0.66, 2.34, 0.66], [9.9, 1.14, 0.62, 1.96, 0.54], [10.3, 0.92, 0.62, 1.68, 0.40], [10.5, 0.66, 0.66, 1.46, 0.28]);
  hull(m, st, (z, q) => (Math.abs(z) > 90 ? (z > 0 ? PAINT : BLACK) : q < 2 ? BLACK : q === 3 ? WHITE : q >= 5 && q <= 6 && z < z1 && z > z0 ? ((z - z0) / ((z1 - z0) / n) % 1 < 0.33 / ((z1 - z0) / n) ? PAINT : WINDOW) : z > 6.9 && z < 9.0 && q >= 9 ? GLASS : z > 6.4 && z < 9.6 && q >= 7 ? BLACK : z > 9.3 && z < 9.95 && (q === 6 || q === 7) ? LAMP : q > 8 && z < 6.2 ? GREY : PAINT));
  m.box(0, 4.02, -5.0, 1.8, 0.26, 4.2, GREY, 0.09).box(0, 0.60, -1.6, 2.5, 0.42, 6.0, BLACK, 0.05); bogie(m, -7.4); bogie(m, 4.6);
  both((s) => m.beam([s * 0.5, 4.3, 0.2], [s * 0.42, 5.0, 1.4], 0.06, STEEL).beam([s * 0.42, 5.0, 1.4], [s * 0.38, 5.66, 0.4], 0.05, STEEL)); m.box(0, 5.66, 0.4, 1.9, 0.06, 0.18, STEEL, 0.02);
  return m.done();
})();

/* ---- people: a helmet, a vest with bright bands, working clothes and boots ---- */
function person(m, x, z, turn = 1, y = 0, pose = 'walk') {
  const a = turn < 0 ? Math.PI + 0.5 : (x * 1.7 + z) % 1.2 - 0.3, c = Math.cos(a), s = Math.sin(a), P = (q) => [x + q[0] * c + q[2] * s, y + q[1], z - q[0] * s + q[2] * c], st = pose === 'walk' ? 0.20 : pose === 'sit' ? 0 : 0.05, sit = pose === 'sit';
  const hat = Math.abs(Math.round(x * 3 + z)) % 3 ? YELLOW : WHITE;
  both((k) => {
    const hip = P([k * 0.09, 0.90, 0]), knee = sit ? P([k * 0.13, 0.88, 0.42]) : P([k * 0.10, 0.49, 0.05 + k * st * 0.55]), foot = sit ? P([k * 0.13, 0.46, 0.44]) : P([k * 0.10, 0.09, k * st - 0.02]);
    m.tube([hip, knee, foot], [0.092, 0.068, 0.052], NAVY, 8).tube([P([k * 0.10, 0.05, (sit ? 0.44 : k * st) - 0.09]), P([k * 0.10, 0.05, (sit ? 0.44 : k * st) + 0.15])], [0.055, 0.045], BLACK, 6);
    const sh = P([k * 0.205, 1.40, 0]), el = pose === 'rake' ? P([k * 0.27, 1.14, 0.16]) : P([k * 0.27, 1.13, sit ? 0.12 : -k * st * 0.4]), hand = pose === 'rake' ? P([k * 0.10, 1.02, 0.36]) : sit ? P([k * 0.17, 1.10, 0.40]) : P([k * 0.25, 0.89, -k * st * 0.4 + 0.10]);
    m.tube([sh, el, hand], [0.058, 0.046, 0.036], NAVY, 7).ball(hand, [0.045, 0.05, 0.045], SKIN, 1, 6, 4);
  });
  const body = [[0.84, 0.150, 0.105], [0.93, 0.170, 0.115], [0.985, 0.176, 0.118], [1.035, 0.180, 0.120], [1.13, 0.192, 0.125], [1.18, 0.198, 0.127], [1.30, 0.210, 0.125], [1.40, 0.200, 0.110], [1.455, 0.120, 0.085], [1.475, 0.055, 0.055]].map(([h, w, d]) => Array.from({ length: 12 }, (_, j) => P([Math.cos(j / 12 * TAU) * w, h, Math.sin(j / 12 * TAU) * d])));
  m.skin(body, (i, j) => (i === 0 ? NAVY : i === 2 || i === 4 ? TAPE : i >= 5 && i < 8 && (j === 1 || j === 4 || j === 7 || j === 10) ? TAPE : i === 8 ? NAVY : VEST), { heart: (i) => P([0, body[i][0][1] - y, 0]) });
  m.tube([P([0, 1.45, 0]), P([0, 1.54, 0.01])], 0.05, SKIN, 7).ball(P([0, 1.63, 0.015]), [0.080, 0.110, 0.095], SKIN, 1, 10, 7).ball(P([0, 1.665, 0.01]), [0.115, 0.115, 0.135], hat, 0.52, 12, 5);
  m.ball(P([0, 1.672, 0.05]), [0.128, 0.018, 0.165], hat, 1, 12, 3);
  if (pose === 'rake') m.tube([P([-0.02, 1.30, 0.20]), P([0.0, 0.05, 1.30])], 0.016, CANVAS, 5).box(...P([0, 0.02, 1.32]), 0.62, 0.05, 0.05, STEEL, 0.01);
  return m;
}
const cone = (m, x, z) => { m.box(x, 0, z, 0.40, 0.04, 0.40, BLACK, 0.01); const ring = (y, r) => Array.from({ length: 12 }, (_, j) => [x + Math.cos(j / 12 * TAU) * r, y, z + Math.sin(j / 12 * TAU) * r]); return m.skin([ring(0.04, 0.155), ring(0.28, 0.115), ring(0.42, 0.090), ring(0.52, 0.072), ring(0.60, 0.058), ring(0.75, 0.030), ring(0.76, 0.005)], (i) => (i === 1 || i === 3 ? TAPE : VEST), { heart: (i) => [x, 0.2, z] }); };

/* ---- the paving train ---- */
const rail = (m, pts, posts = true) => { m.tube(pts, 0.022, BLACK, 6); if (posts) for (const p of pts) m.tube([[p[0], p[1] - 1.0, p[2]], p], 0.02, BLACK, 5); return m; };
export const paver = (() => {
  const m = mesh();
  // tracks
  both((s) => {
    const q = Array.from({ length: 26 }, (_, i) => { const a = i / 26 * TAU; return [Math.sign(Math.cos(a)) * 2.0 * Math.min(1, Math.abs(Math.cos(a)) * 1.6) + Math.cos(a) * 0.42, 0.42 + Math.sin(a) * 0.42]; });
    m.slab(q, s * 1.12, 0.36, BLACK, STEEL); for (const z of [-1.9, -0.95, 0, 0.95, 1.9]) m.wheel(s * 1.24, 0.34, z, 0.25, 0.16, { rim: 0.7, spokes: 1, dish: STEEL, n: 14 });
    m.box(s * 1.16, 0.62, 0, 0.34, 0.18, 3.6, YELLOW, 0.04);
  });
  // engine house
  m.box(0, 0.74, -0.25, 2.44, 1.36, 3.5, YELLOW, 0.12).box(0, 2.08, 0.75, 2.2, 0.10, 1.5, BLACK, 0.03);
  both((s) => { for (let i = 0; i < 5; i++) m.box(s * 1.225, 1.16 + i * 0.13, 0.65, 0.02, 0.06, 1.0, BLACK, 0.01); m.box(s * 1.225, 0.92, -1.0, 0.012, 1.02, 0.02, BLACK, 0.003).box(s * 1.225, 0.92, 0.0, 0.012, 1.02, 0.02, BLACK, 0.003).box(s * 0.92, 1.72, 1.52, 0.30, 0.16, 0.05, LAMP, 0.03); });
  m.tube([[0.85, 2.1, 1.1], [0.85, 2.86, 1.1], [0.85, 2.98, 0.95]], 0.06, STEEL, 9);
  // platform, seats, console, canopy
  m.box(0, 2.08, -1.15, 2.6, 0.08, 1.7, STEEL, 0.02).box(0, 2.16, -0.62, 2.3, 0.62, 0.24, BLACK, 0.05).box(0, 2.72, -0.68, 2.2, 0.06, 0.40, GREY, 0.02);
  both((s) => { m.box(s * 0.78, 2.16, -1.45, 0.50, 0.42, 0.46, BLACK, 0.07).box(s * 0.78, 2.56, -1.70, 0.50, 0.58, 0.12, BLACK, 0.05); m.tube([[s * 1.22, 2.1, -1.95], [s * 1.22, 3.92, -1.95]], 0.035, BLACK, 7).tube([[s * 1.22, 2.1, 0.95], [s * 1.22, 3.92, 0.75]], 0.035, BLACK, 7); });
  m.box(0, 3.90, -0.6, 2.9, 0.12, 3.5, YELLOW, 0.06).box(0, 4.02, -0.6, 0.18, 0.16, 0.18, AMBER, 0.05);
  // hopper
  both((s) => { m.slab([[1.55, 0.72], [1.55, 1.86], [3.95, 1.70], [4.15, 0.95], [3.6, 0.62]], s * 1.62, 0.09, YELLOW).beam([s * 1.62, 1.86, 1.55], [s * 1.62, 1.70, 3.95], 0.13, YELLOW).tube([[s * 0.55, 0.52, 4.15], [s * 1.5, 0.52, 4.15]], 0.14, STEEL, 12).pane([[s * 1.58, 1.80, 1.56], [s * 1.58, 1.66, 3.9], [s * 0.7, 1.12, 3.7], [s * 0.7, 1.12, 1.56]], YELLOW, [-s, 1, 0]); });
  const heap = Array.from({ length: 9 }, (_, i) => Array.from({ length: 9 }, (_, j) => { const u = i / 8, q = (j / 8 - 0.5) * 2; return [q * 1.5, 1.28 + 0.42 * Math.sin(u * 2.6 + 0.3) * (1 - q * q * 0.8) + 0.03 * Math.sin(i * 7 + j * 4), lerp(1.56, 3.85, u)]; }));
  m.skin(heap, STONE, { ring: false, heart: (i) => [0, 0, heap[i][0][2]] }).box(0, 0.60, 2.7, 2.9, 0.42, 2.3, BLACK, 0.03);
  // tow arms, auger, screed with its walkway and end gates
  both((s) => { m.beam([s * 1.52, 0.72, 1.2], [s * 1.52, 0.60, -3.1], 0.14, YELLOW, 0.24).tube([[s * 1.4, 1.75, -1.6], [s * 1.5, 0.75, -2.9]], 0.06, METAL, 8).box(s * 3.70, 0.03, -3.2, 0.06, 0.52, 1.7, YELLOW, 0.02).tube([[s * 3.55, 0.6, -3.5], [s * 3.55, 1.35, -3.5]], 0.025, BLACK, 6).box(s * 3.55, 1.30, -3.5, 0.28, 0.20, 0.12, BLACK, 0.03); });
  m.tube([[-3.4, 0.34, -2.45], [3.4, 0.34, -2.45]], 0.13, STEEL, 10).box(0, 0.06, -3.25, 7.3, 0.40, 0.86, YELLOW, 0.05).box(0, 0.46, -3.35, 4.2, 0.30, 0.60, YELLOW, 0.05).box(0, 0.30, -3.88, 7.2, 0.05, 0.42, STEEL, 0.01).box(0, 0.02, -3.25, 7.36, 0.06, 0.90, STEEL, 0.01);
  for (let i = 0; i < 9; i++) m.box(lerp(-3.2, 3.2, i / 8), 0.12, -3.70, 0.03, 0.30, 0.03, BLACK, 0.005);
  rail(m, [[-1.9, 1.42, -3.62], [1.9, 1.42, -3.62]]);
  person(m, 0.78, -1.40, 1, 1.72, 'sit'); person(m, -4.5, -3.4, 1, 0, 'stand'); person(m, 4.5, -4.3, -1); person(m, -1.9, -6.0, 1, 0, 'rake'); person(m, 2.7, -6.7, 1, 0, 'rake');
  return m.done();
})();
export const roller = (() => {
  const m = mesh();
  for (const z of [1.72, -1.72]) {
    const R = 0.68, ring = (x, r) => Array.from({ length: 40 }, (_, j) => [x, 0.68 + Math.sin(j / 40 * TAU) * r, z + Math.cos(j / 40 * TAU) * r]);
    m.skin([ring(-1.0, R * 0.985), ring(-0.985, R), ring(0.985, R), ring(1.0, R * 0.985)], STEEL, { heart: () => [0, 0.68, z] });
    both((s) => { m.pane(ring(s * 0.96, R * 0.99), BLACK, [s, 0, 0]).pane(ring(s * 0.962, R * 0.42), STEEL, [s, 0, 0]); m.slab([[z - 0.24, 0.52], [z - 0.24, 1.42], [z + 0.24, 1.42], [z + 0.24, 0.52], [z, 0.40]], s * 1.07, 0.08, YELLOW); });
    m.box(0, 1.36, z, 2.22, 0.20, 1.10, YELLOW, 0.06).box(0, 1.20, z + Math.sign(z) * 0.62, 1.96, 0.10, 0.08, BLACK, 0.02);
  }
  const lean = (d) => (p) => [p[0], p[1] - (p[1] > 1.7 ? 0.22 * smooth(0.6, 2.3, d * p[2]) : 0), p[2]];
  m.box(0, 1.50, 1.45, 1.55, 0.62, 1.75, YELLOW, 0.14, lean(1)).box(0, 1.50, -1.55, 1.55, 0.52, 1.5, YELLOW, 0.14, lean(-1)).box(0, 0.92, 0, 1.3, 0.56, 1.5, BLACK, 0.06).box(0, 1.44, 0, 1.75, 0.10, 1.65, STEEL, 0.02);
  both((s) => { for (let i = 0; i < 4; i++) m.box(s * 0.78, 1.62 + i * 0.09, 1.55, 0.02, 0.04, 0.8, BLACK, 0.008); for (const z of [2.36, -2.33]) m.box(s * 0.52, 1.62, z, 0.20, 0.14, 0.06, z > 0 ? LAMP : TAIL, 0.03); for (const z of [0.78, -0.86]) m.tube([[s * 0.80, 1.5, z], [s * 0.80, 3.02, z * 0.9]], 0.04, BLACK, 7); rail(m, [[s * 0.84, 2.22, 0.5], [s * 0.84, 2.22, -0.62]], false); });
  m.box(0, 3.0, -0.04, 1.95, 0.11, 2.15, YELLOW, 0.06).box(0.55, 3.11, -0.6, 0.16, 0.15, 0.16, AMBER, 0.05).box(0, 1.54, -0.30, 0.52, 0.40, 0.46, BLACK, 0.07).box(0, 1.94, -0.54, 0.52, 0.52, 0.12, BLACK, 0.05).tube([[0, 1.5, 0.52], [0, 2.18, 0.34]], 0.035, BLACK, 7);
  m.skin([0, 1].map((k) => Array.from({ length: 16 }, (_, j) => [Math.cos(j / 16 * TAU) * (0.19 + k * 0.025), 2.20 + Math.sin(j / 16 * TAU) * 0.06, 0.33 + Math.sin(j / 16 * TAU) * (0.18 + k * 0.025)])), BLACK, { heart: () => [0, 2, 0.3] });
  person(m, 0, -0.24, 1, 1.10, 'sit');
  return m.done();
})();
export const gang = (() => { const m = mesh(); person(m, 0, 0, 1, 0, 'stand'); person(m, 1.4, 0.8, -1); person(m, -2.6, 2.2); for (const z of [-3, 1, 5, 9]) cone(m, 4.4, z); return m.done(); })();

/* the frame that lifts a bridge segment: two trusses anchored behind the edge of the deck, reaching out over it; and the barge the segments come on */
export const lifter = (() => {
  const m = mesh(), strut = (x, a, b, w, mat = GREEN) => m.beam([x, a[1], a[0]], [x, b[1], b[0]], w, mat);
  for (const x of [-9.5, 9.5]) {
    strut(x, [-9.5, -0.2], [-0.4, -0.2], 0.55); strut(x, [-9.4, 4.9], [6.3, 4.9], 0.62);
    strut(x, [-9.2, -0.2], [-9.2, 4.9], 0.42); strut(x, [-0.8, -0.2], [-0.8, 4.9], 0.5);
    strut(x, [-9.2, 4.9], [-5, -0.2], 0.3); strut(x, [-5, -0.2], [-0.8, 4.9], 0.3); strut(x, [-0.8, 1.2], [5.6, 4.9], 0.36);
    for (const [z, y] of [[-9.2, 4.9], [-5, -0.1], [-0.8, 4.9], [-0.8, 0.9], [-9.2, 0]]) m.box(x, y - 0.42, z, 0.62, 0.84, 0.95, GREEN, 0.02);
    m.box(x, 5.2, -6.4, 1.5, 1.2, 2.0, GREY, 0.08).box(x, 5.2, 2.6, 1.3, 0.8, 4.4, YELLOW, 0.10).tube([[x - 0.5, 6.05, 1.3], [x + 0.5, 6.05, 1.3]], 0.34, STEEL, 14).tube([[x - 0.5, 6.05, 3.7], [x + 0.5, 6.05, 3.7]], 0.34, STEEL, 14);
    for (const z of [0.9, 4.4]) for (const d of [-0.09, 0.09]) m.box(x + d, -1, z, 0.05, 6, 0.05, ROPE, 0.01);
    rail(m, [[x + Math.sign(x) * 0.7, 6.1, -9.0], [x + Math.sign(x) * 0.7, 6.1, -3.0], [x + Math.sign(x) * 0.7, 6.1, 0.2]]);
  }
  for (const z of [-9.2, -0.8, 5.6]) m.beam([-9.5, 4.95, z], [9.5, 4.95, z], 0.5, GREEN);
  m.box(0, 0, -5, 17, 0.12, 0.3, BLACK, 0.02); person(m, -3, -4); person(m, 4.2, -2.2, -1); person(m, 6.6, -6.5, 1, 0, 'stand');
  return m.done();
})();
export const barge = (() => {
  const m = mesh().slab([[-7.5, 0.1], [-6.6, -0.6], [6.6, -0.6], [7.5, 0.1], [7.5, 1.5], [-7.5, 1.5]], 0, 35, STEEL).box(0, 1.5, 0, 34.4, 0.10, 14.2, CANVAS, 0.02).box(0, 0.72, 0, 35.1, 0.22, 15.1, BLACK, 0.05);
  m.box(-14.6, 1.6, -2.6, 4.4, 2.8, 5.2, WHITE, 0.08).box(-14.6, 2.9, -2.6, 4.45, 0.85, 5.25, GLASS, 0.03).box(-14.6, 4.4, -2.6, 5.0, 0.16, 5.8, GREEN, 0.05).box(14.8, 1.6, 3.4, 2.4, 1.0, 2.4, YELLOW, 0.08).tube([[14.8, 2.6, 3.4], [14.8, 3.6, 3.4]], 0.3, STEEL, 10);
  for (let i = 0; i < 9; i++) both((s) => { const x = lerp(-15, 15, i / 8); m.tube([[x, 1.5, s * 7.35], [x, 1.95, s * 7.35]], 0.16, BLACK, 8); });
  return m.done();
})();

/* A tower crane: its mast, and separately the arm that swings. Heights are above the road; the mast goes down to the valley floor. */
export const mast = (() => {
  const m = mesh(), lo = -96, hi = 74, w = 1.15, step = 6.8;
  for (const x of [-w, w]) for (const z of [-w, w]) m.beam([x, lo, z], [x, hi, z], 0.24, YELLOW);
  for (let y = lo, i = 0; y < hi - 1; y += step, i++) { const t = Math.min(hi, y + step), e = i % 2 ? 1 : -1; for (const k of [-w, w]) { m.beam([k, y, -w * e], [k, t, w * e], 0.13, YELLOW); m.beam([-w * e, y, k], [w * e, t, k], 0.13, YELLOW); } }
  return m.done();
})();
export const jib = (() => {
  const m = mesh(), y = 75.4, L = 52, B = -17;
  m.box(0, y - 0.4, 0, 3.0, 1.2, 3.0, YELLOW, 0.1).box(1.9, y - 2.4, 1.6, 1.7, 2.2, 2.2, WHITE, 0.1).box(1.9, y - 1.6, 2.3, 1.75, 1.0, 1.2, GLASS, 0.04);
  for (const x of [-0.8, 0.8]) m.beam([x, y, B], [x, y, L], 0.22, YELLOW);
  m.beam([0, y + 1.7, 2], [0, y + 1.7, L - 3], 0.22, YELLOW);
  for (let z = 2, i = 0; z < L - 5; z += 3.2, i++) for (const x of [-0.8, 0.8]) { m.beam([x, y, z], [0, y + 1.7, z + 1.6], 0.11, YELLOW); m.beam([0, y + 1.7, z + 1.6], [x, y, z + 3.2], 0.11, YELLOW); }
  m.beam([0, y, 0], [0, y + 9, 0], 0.5, YELLOW); for (const z of [L * 0.62, L * 0.3]) m.beam([0, y + 9, 0], [0, y + 1.7, z], 0.1, STEEL); m.beam([0, y + 9, 0], [0, y + 0.2, B + 1], 0.12, STEEL);
  for (const z of [B + 1.4, B + 3.6]) m.box(0, y - 2.4, z, 2.2, 3.0, 1.8, CANVAS, 0.05);
  const h = 30; m.box(0, y - 0.6, h, 1.4, 0.5, 1.8, STEEL, 0.05); for (const x of [-0.35, 0.35]) m.beam([x, y - 1, h], [x, y - 30, h], 0.07, ROPE); m.box(0, y - 32.5, h, 5.5, 1.6, 2.4, CANVAS, 0.05);
  return m.done();
})();
