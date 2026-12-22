/* The same vehicles as in vehicles.js, in few shapes: what stands in for them far from the camera. */
import { TAU, norm } from './math.js';

/* materials: 0 paint, 1 glass, 2 head lamps, 3 tail lamps, 4 grey body, 5 lit window, 6 rubber, 7 timber and canvas, 8 machine yellow, 9 work vest, 10 painted steel, 12 hoist ropes */
function mesh() {
  const v = [], ix = [], o = {
    face(pts, m, flip) {                                     // a flat polygon
      const [A, B, C] = pts, n = norm([(B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])]).map((q) => (flip ? -q : q)), k = v.length / 7;
      for (const p of pts) v.push(...p, ...n, m);
      for (let i = 1; i < pts.length - 1; i++) ix.push(k, k + i, k + i + 1);
      return o;
    },
    /** A body drawn from the side: points [z, y, half width], going round; each edge may have its own material. */
    side(pts, m, edge = {}, cx = 0) {
      const n = pts.length, L = pts.map(([z, y, w]) => [cx - w, y, z]), Rr = pts.map(([z, y, w]) => [cx + w, y, z]);
      const area = pts.reduce((a, p, i) => { const q = pts[(i + 1) % n]; return a + p[0] * q[1] - q[0] * p[1]; }, 0), f = area < 0;
      o.face(Rr, m, f); o.face(L, m, !f);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; o.face([L[i], L[j], Rr[j], Rr[i]], edge[i] ?? m, f); }
      return o;
    },
    box(x, y, z, w, h, d, m, top = 1) { return o.side([[z - d / 2, y, w / 2], [z - d / 2 * top, y + h, w / 2 * top], [z + d / 2 * top, y + h, w / 2 * top], [z + d / 2, y, w / 2]], m, {}, x); },
    wheel(x, y, z, r, w, m = 6, n = 10) {
      const a = [], b = [];
      for (let i = 0; i < n; i++) { const q = i / n * TAU; a.push([x - w / 2, y + Math.sin(q) * r, z + Math.cos(q) * r]); b.push([x + w / 2, y + Math.sin(q) * r, z + Math.cos(q) * r]); }
      o.face(b, m, true); o.face(a, m);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; o.face([a[i], a[j], b[j], b[i]], m, true); }
      return o;
    },
    wheels(zs, x, r, w) { for (const z of zs) for (const s of [-1, 1]) o.wheel(s * x, r, z, r, w); return o; },
    done: () => ({ v: new Float32Array(v), ix: new Uint16Array(ix) }),
  };
  return o;
}
const lamps = (m, zf, zb, x, yf, yb) => { for (const s of [-1, 1]) m.box(s * x, yf, zf, 0.36, 0.16, 0.08, 2).box(s * x, yb, zb, 0.30, 0.20, 0.08, 3); return m; };

export const car = lamps(mesh()
  .side([[-2.12, 0.30, 0.80], [-2.24, 0.62, 0.87], [-2.14, 0.98, 0.84], [0.95, 0.99, 0.84], [2.02, 0.80, 0.82], [2.24, 0.56, 0.80], [2.12, 0.28, 0.78]], 0)
  .side([[-2.02, 0.97, 0.82], [-1.42, 1.42, 0.66], [0.12, 1.45, 0.66], [1.06, 0.98, 0.82]], 1)
  .side([[-1.50, 1.38, 0.68], [-1.36, 1.485, 0.60], [0.06, 1.505, 0.60], [0.24, 1.42, 0.68]], 0)
  .wheels([-1.36, 1.38], 0.80, 0.32, 0.22), 2.18, -2.22, 0.60, 0.60, 0.76).done();
export const suv = lamps(mesh()
  .side([[-2.16, 0.36, 0.84], [-2.26, 0.80, 0.91], [-2.20, 1.10, 0.89], [1.00, 1.12, 0.89], [2.10, 0.98, 0.87], [2.28, 0.70, 0.85], [2.18, 0.36, 0.83]], 0)
  .side([[-2.16, 1.08, 0.87], [-2.02, 1.66, 0.74], [0.18, 1.70, 0.74], [0.98, 1.11, 0.87]], 1)
  .side([[-2.10, 1.60, 0.76], [-2.00, 1.76, 0.68], [0.10, 1.78, 0.68], [0.30, 1.66, 0.76]], 0)
  .wheels([-1.40, 1.42], 0.84, 0.37, 0.25), 2.24, -2.24, 0.64, 0.80, 0.94).done();
const cab = (m, z, paint) => m
  .side([[z - 1.1, 0.75, 1.18], [z - 1.1, 2.80, 1.14], [z + 0.62, 2.86, 1.10], [z + 0.86, 1.86, 1.18], [z + 0.90, 0.62, 1.18]], paint)
  .face([[-1.0, 1.96, z + 0.875], [1.0, 1.96, z + 0.875], [0.94, 2.66, z + 0.70], [-0.94, 2.66, z + 0.70]], 1)
  .box(0, 1.78, z - 0.05, 2.40, 0.72, 0.90, 1).box(0, 0.42, z + 0.80, 2.3, 0.34, 0.24, 6);
/* a goods lorry with a timber body under canvas, and one with a steel box */
export const lorry = lamps(cab(mesh(), 4.0, 0)
  .box(0, 0.86, -0.7, 0.9, 0.26, 8.6, 6).box(0, 1.10, -1.05, 2.46, 1.35, 6.9, 0).side([[-4.5, 2.42, 1.23], [-4.45, 2.95, 0.96], [2.35, 2.98, 0.96], [2.40, 2.42, 1.23]], 7)
  .wheels([3.75, -1.9, -3.2], 1.02, 0.52, 0.34), 4.93, -4.52, 0.86, 0.82, 0.92).done();
export const boxer = lamps(cab(mesh(), 5.0, 4)
  .box(0, 0.86, -0.8, 0.9, 0.26, 10.4, 6).box(0, 1.14, -1.2, 2.50, 2.62, 9.2, 0)
  .wheels([4.75, -2.2, -3.5, -4.8], 1.02, 0.52, 0.34), 5.93, -5.82, 0.86, 0.82, 0.96).done();
export const bus = lamps(mesh()
  .side([[-5.45, 0.48, 1.24], [-5.55, 1.5, 1.27], [-5.45, 3.18, 1.20], [5.30, 3.22, 1.20], [5.52, 2.2, 1.26], [5.50, 0.48, 1.24]], 0)
  .box(0, 1.52, -0.2, 2.56, 0.98, 10.3, 5).face([[-1.12, 1.30, 5.58], [1.12, 1.30, 5.58], [1.08, 2.90, 5.44], [-1.08, 2.90, 5.44]], 1).box(0, 3.20, -1.4, 1.7, 0.22, 3.2, 4)
  .wheels([3.5, -3.1], 1.06, 0.50, 0.32), 5.54, -5.54, 0.92, 0.74, 0.92).done();

export const coach = mesh().side([[-11.2, 1.0, 1.52], [-11.2, 3.5, 1.56], [-11.1, 4.0, 1.30], [11.1, 4.0, 1.30], [11.2, 3.5, 1.56], [11.2, 1.0, 1.52]], 0).box(0, 2.32, 0, 3.16, 0.86, 20.2, 5).box(0, 1.52, 0, 3.15, 0.34, 22.2, 4).box(0, 0.40, 7.6, 2.4, 0.62, 3.2, 6).box(0, 0.40, -7.6, 2.4, 0.62, 3.2, 6).done();
export const engine = mesh()
  .side([[-9.4, 1.0, 1.50], [-9.4, 3.6, 1.52], [-9.1, 4.0, 1.30], [7.2, 4.0, 1.30], [8.6, 3.4, 1.46], [9.4, 2.2, 1.50], [9.5, 1.0, 1.50]], 0, { 4: 1 })
  .box(0, 1.35, -0.4, 3.08, 0.42, 17.6, 4).box(0, 2.6, 6.9, 3.10, 0.78, 1.7, 1).box(0, 0.4, 5.6, 2.4, 0.62, 4.2, 6).box(0, 0.4, -5.6, 2.4, 0.62, 4.2, 6)
  .box(0, 4.0, -3.6, 1.5, 0.3, 2.2, 6).box(-0.7, 1.5, 9.5, 0.34, 0.24, 0.1, 2).box(0.7, 1.5, 9.5, 0.34, 0.24, 0.1, 2).done();

const person = (m, x, z, turn = 1) => m.box(x - 0.11, 0, z, 0.17, 0.84, 0.2, 6).box(x + 0.11, 0, z + 0.12 * turn, 0.17, 0.84, 0.2, 6).box(x, 0.82, z, 0.46, 0.62, 0.28, 9).box(x - 0.3, 0.86, z + 0.1 * turn, 0.13, 0.56, 0.16, 9).box(x + 0.3, 0.86, z, 0.13, 0.56, 0.16, 9).box(x, 1.47, z, 0.2, 0.17, 0.2, 7).box(x, 1.61, z, 0.27, 0.13, 0.29, 8, 0.7);
/* the paver, its screed on the new mat behind it, the hopper in front, a canopy, and the crew walking with it */
export const paver = (() => {
  const m = mesh()
    .side([[1.7, 0.75, 1.55], [1.6, 1.75, 1.75], [4.1, 1.85, 1.85], [4.3, 0.95, 1.55]], 8).box(0, 1.55, 2.9, 2.9, 0.34, 2.0, 6)
    .side([[-2.6, 0.62, 1.25], [-2.6, 2.05, 1.25], [1.5, 2.15, 1.25], [1.7, 0.62, 1.25]], 8).box(0, 2.1, -0.6, 2.2, 0.12, 2.0, 6).box(0.5, 2.1, 0.2, 0.7, 0.75, 0.5, 6)
    .box(0, 0.12, -3.5, 7.6, 0.55, 1.0, 8).box(0, 0.67, -3.65, 7.4, 0.10, 0.8, 6).box(-3.72, 0.10, -3.4, 0.12, 0.75, 1.6, 6).box(3.72, 0.10, -3.4, 0.12, 0.75, 1.6, 6);
  for (const s of [-1, 1]) m.side([[-2.5, 0.0, 0.24], [-2.75, 0.4, 0.24], [-2.4, 0.78, 0.24], [2.5, 0.78, 0.24], [2.85, 0.4, 0.24], [2.6, 0.0, 0.24]], 6, {}, s * 1.12).box(s * 1.05, 2.2, -1.5, 0.08, 1.35, 0.08, 6).box(s * 1.05, 2.2, 0.9, 0.08, 1.35, 0.08, 6).box(s * 1.7, 0.45, -2.2, 0.16, 0.2, 2.9, 8);
  m.box(0, 3.55, -0.3, 2.7, 0.10, 3.1, 8);
  person(m, -4.5, -3.2); person(m, 4.4, -4.4, -1); person(m, -2.2, -5.2); person(m, 3.0, -5.9, -1); person(m, 0.2, 2.1 - 2.2 + 0.0, 1);
  return m.done();
})();
export const roller = (() => {
  const m = mesh().wheel(0, 0.72, 1.75, 0.72, 2.1, 6, 18).wheel(0, 0.72, -1.75, 0.72, 2.1, 6, 18)
    .side([[-2.3, 1.05, 0.95], [-2.3, 1.75, 0.95], [-0.7, 1.85, 0.95], [0.9, 1.85, 0.95], [2.3, 1.65, 0.95], [2.3, 1.05, 0.95]], 8).box(0, 1.84, -0.2, 1.3, 0.55, 0.7, 6).box(0, 3.2, -0.1, 2.0, 0.10, 2.2, 8);
  for (const x of [-0.85, 0.85]) for (const z of [-0.95, 0.8]) m.box(x, 1.8, z, 0.08, 1.42, 0.08, 6);
  m.box(0, 2.2, -0.3, 0.46, 0.62, 0.28, 9).box(0, 2.86, -0.3, 0.26, 0.22, 0.28, 8);
  return m.done();
})();
export const tipper = lamps(cab(mesh(), 3.3, 8)
  .box(0, 0.86, -0.6, 0.9, 0.3, 7.6, 6).side([[-4.3, 1.55, 1.18], [-4.6, 2.75, 1.28], [1.95, 3.0, 1.28], [1.7, 1.2, 1.1], [-3.4, 1.2, 1.1]], 8).box(0, 2.62, -1.3, 2.2, 0.34, 5.4, 6, 0.8)
  .wheels([3.05, -1.9, -3.2], 1.0, 0.54, 0.36), 4.23, -4.5, 0.86, 0.82, 1.0).done();
export const gang = (() => { const m = mesh(); person(m, 0, 0); person(m, 1.4, 0.8, -1); person(m, -2.6, 2.2); for (const z of [-3, 1, 5, 9]) m.side([[z - 0.16, 0, 0.16], [z, 0.72, 0.03], [z + 0.16, 0, 0.16]], 9, {}, 4.4); return m.done(); })();

/* the frame that lifts a bridge segment: two trusses anchored behind the edge of the deck, reaching out over it; and the barge the segments come on */
export const lifter = (() => {
  const m = mesh(), strut = (x, a, b, w, mat = 10) => { const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d), n = [-d[1] / l * w / 2, d[0] / l * w / 2]; m.side([[a[0] - n[0], a[1] - n[1], w / 2], [a[0] + n[0], a[1] + n[1], w / 2], [b[0] + n[0], b[1] + n[1], w / 2], [b[0] - n[0], b[1] - n[1], w / 2]], mat, {}, x); };
  for (const x of [-9.5, 9.5]) {
    strut(x, [-9.5, -0.2], [-0.4, -0.2], 0.55); strut(x, [-9.2, 4.9], [6.2, 4.9], 0.62);
    strut(x, [-9.2, -0.2], [-9.2, 4.9], 0.42); strut(x, [-0.8, -0.2], [-0.8, 4.9], 0.5);
    strut(x, [-9.2, 4.9], [-5, -0.2], 0.3); strut(x, [-5, -0.2], [-0.8, 4.9], 0.3); strut(x, [-0.8, 1.2], [5.6, 4.9], 0.36);
    m.box(x, 5.2, -6.4, 1.5, 1.2, 2.0, 4).box(x, 5.2, 2.6, 1.3, 0.8, 4.4, 8);
    for (const z of [0.9, 4.4]) m.box(x, -1, z, 0.16, 6, 0.16, 12);
  }
  for (const z of [-9.2, -0.8, 5.6]) m.box(0, 4.7, z, 19, 0.5, 0.5, 10);
  m.box(0, 0, -5, 17, 0.12, 0.3, 6); person(m, -3, -4); person(m, 4.2, -2.2, -1); person(m, 6.6, -6.5);
  return m.done();
})();
export const barge = mesh().side([[-7.5, -0.6, 17], [-7.5, 1.5, 18], [7.5, 1.5, 18], [7.5, -0.6, 17]], 6).box(0, 1.5, 0, 34, 0.12, 14, 7).box(-14.6, 1.6, -2.6, 4.4, 2.8, 5.2, 4).box(-14.6, 2.9, -2.6, 4.5, 0.9, 5.3, 1).box(-14.6, 4.4, -2.6, 5.0, 0.16, 5.8, 10).box(14.8, 1.6, 3.4, 2.4, 1.0, 2.4, 8).done();
