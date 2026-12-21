/*
 * The land: one alignment and the ground it crosses.
 *
 * Everything is placed in road coordinates: s, metres along the alignment, and
 * t, metres to the right of it. The ground is a contour model, the way an
 * architect cuts one from board: level sheets DH thick, stacked.
 */
import { TAU, clamp, curve, lerp, noise, smooth } from './math.js';

export const S0 = -640, S1 = 6900, STEP = 4;
export const DH = 7;          // thickness of one sheet
export const HW = 18;         // half the width of the road's formation
export const EDGE = 420;      // where the model ends, to each side

/* Places along the alignment that the ground, the structures and the camera share. */
export const AT = {
  valley: [420, 1190], pylons: [560, 800, 1040],
  cut: 1335, cross: 1700,
  town: [2090, 2520],
  river: 2800, piers: [2680, 2800, 2920], abut: [2618, 2982],
  rail: [3040, 3760],
  water: [3790, 4130],
  power: [4230, 4760],
  plots: [4930, 5480],
};

export const road = curve([
  [S0, 63], [0, 62], [300, 61], [1200, 60], [1560, 59], [1900, 55], [2150, 40], [2420, 37], [2620, 42], [2800, 45],
  [2980, 42], [3150, 34], [3400, 31], [3780, 28], [4050, 28], [4350, 38], [4560, 40], [4900, 25], [5200, 21], [S1, 20],
]);

/* ---- the alignment ---- */
const heading = (s) => 0.30 * Math.sin(TAU * (s - 120) / 1950) + 0.09 * Math.sin(TAU * s / 1010 + 1.3);

export function makePath() {
  const n = Math.floor((S1 - S0) / STEP) + 1;
  const p = new Float32Array(n * 4);           // x, y, z, heading
  let x = 0, z = -S0;
  for (let i = 0; i < n; i++) {
    const s = S0 + i * STEP;
    p.set([x, road(s), z, heading(s)], i * 4);
    const h = heading(s + STEP / 2);
    x += Math.sin(h) * STEP; z -= Math.cos(h) * STEP;
  }
  /** The point at s, t (y is the road's own level there), with the direction of travel and the direction to the right. */
  const at = (s, t = 0) => {
    const f = clamp((s - S0) / STEP, 0, n - 1.001), i = Math.floor(f), k = f - i, a = i * 4;
    const h = lerp(p[a + 3], p[a + 7], k), tx = Math.sin(h), tz = -Math.cos(h);
    return { x: lerp(p[a], p[a + 4], k) - tz * t, y: road(s), z: lerp(p[a + 2], p[a + 6], k) + tx * t, tx, tz, rx: -tz, rz: tx, h };
  };
  return { n, data: p, at };
}

/* ---- the ground ---- */
const plain = curve([
  [S0, 54], [0, 52], [400, 50], [1200, 50], [1335, 58], [1500, 55], [1950, 51], [2120, 33], [2600, 31], [2990, 28],
  [3300, 26], [3700, 21], [4150, 21], [4400, 30], [4600, 32], [4880, 16], [5500, 15], [5900, 17], [S1, 18],
]);
const relief = curve([
  [S0, 95], [0, 110], [500, 120], [1200, 110], [1450, 90], [1700, 62], [2100, 58], [2400, 52], [2800, 80], [3100, 46],
  [3700, 40], [4000, 52], [4350, 118], [4650, 112], [4950, 30], [5450, 34], [5800, 80], [S1, 90],
]);
const hills = (x, z) => 0.6 * noise(x / 330 + 7.3, z / 330 + 2.1) + 0.28 * noise(x / 150 + 31, z / 150 + 11) + 0.12 * noise(x / 66 + 3, z / 66 + 71);
const zone = (s, t, a, b, l, r, f) => smooth(a - f, a, s) * (1 - smooth(b, b + f, s)) * smooth(l - f, l, t) * (1 - smooth(r, r + f, t));

/** The ground's height before it is cut into sheets. */
export function height(s, t, x, z) {
  const at = Math.abs(t), n = hills(x, z), yr = road(s) - 4.4;
  let h = plain(s) + relief(s) * (n - 0.3) * 1.25 * smooth(16, 250, at) + 9 * (noise(x / 58, z / 58) - 0.5) * smooth(26, 80, at);

  // the ridge the expressway cuts through
  h += Math.exp(-(((s - AT.cut - t * 0.22) / 92) ** 2)) * (50 + 22 * noise(t / 80 + 5, 1.7));

  // the valley under the viaduct: open to the left, its floor lost below the mist
  const a = AT.valley[0] + (t < 0 ? t * 0.85 : t * 0.3), b = AT.valley[1] + (t < 0 ? -t * 0.35 : -t * 0.1);
  const v = smooth(a - 50, a + 170, s) * (1 - smooth(b - 170, b + 50, s));
  h = lerp(h, -66 + 116 * Math.pow(n, 1.5) * smooth(30, 200, at), v);

  // the river: a trench with a gentle bend
  const c = AT.river + 46 * Math.sin(t / 120), d = Math.abs(s - c);
  const w = 1 - smooth(74, 172, d);
  h = lerp(h, -9, w);

  // level ground for the interchange, the town, the water works and the plots
  h = lerp(h, road(s) - 4.6, zone(s, t, 1455, 1950, -285, 285, 60) * smooth(HW, HW + 10, at));
  h = lerp(h, 33.2, zone(s, t, AT.town[0], AT.town[1], 46, 330, 46));
  h = lerp(h, 21.2, zone(s, t, AT.water[0], AT.water[1], 30, 270, 40));
  h = lerp(h, 15.2, zone(s, t, AT.plots[0] - 20, AT.plots[1] + 20, -330, 330, 60));

  // cut and fill: the ground meets the formation at an honest slope, except where a structure carries the road
  const railway = smooth(AT.rail[0] - 40, AT.rail[0] + 30, s) * (1 - smooth(AT.rail[1] - 30, AT.rail[1] + 40, s));
  const half = HW + 3 + (t < 0 ? 46 * railway : 0), e = Math.max(0, at - half);
  const steep = lerp(0.62, 1.9, Math.exp(-(((s - AT.cut) / 150) ** 2)));
  h = lerp(clamp(h, yr - e * 0.6, yr + e * steep), h, Math.max(v, w));

  // the model's own edge falls away into the mist
  return lerp(h, -90, smooth(EDGE - 90, EDGE - 6, at));
}

/* Rows across the road: close together near it, wide apart at the edges. */
const ROWS = (() => {
  const half = [0, 10, 21, 26, 31, 37, 44, 52, 60, 69, 79, 90, 102, 114, 127, 141, 155, 170, 186, 202, 219, 237, 255, 274, 294, 314, 334, 354, 374, 397, 420];
  return [...half.slice(1).reverse().map((v) => -v), ...half];
})();
const DS = 8, CHUNK = 40;

/** The stacked sheets, as chunks of [vertices, indices] along the road. Each vertex: position, normal and shade, smooth height in sheets, slope. */
export function buildLand(path) {
  const nS = Math.floor((S1 - S0) / DS) + 1, nT = ROWS.length, N = nS * nT;
  const X = new Float32Array(N), Z = new Float32Array(N), H = new Float32Array(N), GX = new Float32Array(N), GZ = new Float32Array(N), AO = new Float32Array(N);
  for (let i = 0; i < nS; i++) {
    const s = S0 + i * DS, f = path.at(s);
    for (let j = 0; j < nT; j++) {
      const k = i * nT + j, t = ROWS[j];
      X[k] = f.x + f.rx * t; Z[k] = f.z + f.rz * t;
      H[k] = height(s, t, X[k], Z[k]) / DH + 0.0007;
    }
  }
  const hAt = (i, j) => H[clamp(i, 0, nS - 1) * nT + clamp(j, 0, nT - 1)];
  const reach = [[2, 14], [4, 28], [8, 55], [14, 95], [24, 160]];
  for (let i = 0; i < nS; i++) {
    const f = path.at(S0 + i * DS);
    for (let j = 0; j < nT; j++) {
      const k = i * nT + j, j0 = Math.max(0, j - 1), j1 = Math.min(nT - 1, j + 1);
      const ds = (hAt(i + 1, j) - hAt(i - 1, j)) / (2 * DS), dt = (H[i * nT + j1] - H[i * nT + j0]) / (ROWS[j1] - ROWS[j0]);
      GX[k] = f.tx * ds + f.rx * dt; GZ[k] = f.tz * ds + f.rz * dt;
      // how much sky a point sees, from the highest ground in eight directions
      let sum = 0;
      for (let q = 0; q < 8; q++) {
        const ca = Math.cos(q * TAU / 8), sa = Math.sin(q * TAU / 8);
        let top = 0;
        for (const [, r] of reach) {
          const ti = ROWS[j] + sa * r;
          let jj = j;
          while (jj < nT - 1 && ROWS[jj] < ti) jj++;
          while (jj > 0 && ROWS[jj] > ti) jj--;
          top = Math.max(top, ((hAt(i + Math.round(ca * r / DS), jj) - H[k]) * DH) / r);
        }
        sum += top / Math.sqrt(1 + top * top);
      }
      AO[k] = clamp(1 - sum / 8 * 1.25, 0.18, 1);
    }
  }

  const chunks = [];
  const BEVEL = 0.5;
  for (let i0 = 0; i0 < nS - 1; i0 += CHUNK) {
    let cap = 60000, buf = new ArrayBuffer(cap * 24), F = new Float32Array(buf), U = new Uint32Array(buf), nv = 0;
    const idx = [];
    const vert = (x, y, z, nx, ny, nz, ao, hh, sl) => {
      if (nv === cap) { cap *= 2; const b = new ArrayBuffer(cap * 24); new Uint32Array(b).set(U); buf = b; F = new Float32Array(b); U = new Uint32Array(b); }
      const o = nv * 6;
      F[o] = x; F[o + 1] = y; F[o + 2] = z;
      U[o + 3] = (nx * 127 & 255) | ((ny * 127 & 255) << 8) | ((nz * 127 & 255) << 16) | ((ao * 127 & 255) << 24);
      F[o + 4] = hh; F[o + 5] = sl;
      return nv++;
    };
    const mixV = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    const clip = (poly, lv, keepAbove) => {
      const out = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], ina = keepAbove ? a[2] >= lv : a[2] <= lv, inb = keepAbove ? b[2] >= lv : b[2] <= lv;
        if (ina) out.push(a);
        if (ina !== inb) { const m = mixV(a, b, (lv - a[2]) / (b[2] - a[2])); m[2] = lv; out.push(m); }
      }
      return out;
    };
    const shared = new Map();
    const corner = (v, k) => {
      let q = shared.get(v[6]);
      if (q === undefined) { q = vert(v[0], k * DH, v[1], 0, 1, 0, v[5], v[2], Math.hypot(v[3], v[4])); shared.set(v[6], q); }
      return q;
    };
    const face = (poly, k) => {
      if (poly.length < 3) return;
      const y = k * DH, first = nv;
      for (const v of poly) vert(v[0], y, v[1], 0, 1, 0, v[5], v[2], Math.hypot(v[3], v[4]));
      for (let q = 1; q < poly.length - 1; q++) idx.push(first, first + q, first + q + 1);
    };
    const tri = (a, b, c) => {
      const lo = Math.floor(Math.min(a[2], b[2], c[2])), hi = Math.floor(Math.max(a[2], b[2], c[2]));
      if (lo === hi) { idx.push(corner(a, lo), corner(b, lo), corner(c, lo)); return; }
      for (let k = lo; k <= hi; k++) {
        let poly = [a, b, c];
        if (k > lo) poly = clip(poly, k, true);
        if (k < hi) poly = clip(poly, k + 1, false);
        face(poly, k);
        if (k === lo) continue;
        // the sheet's cut edge: a small bevel, then the face down to the sheet below
        const e = [];
        for (const [p, q] of [[a, b], [b, c], [c, a]]) if ((p[2] >= k) !== (q[2] >= k)) e.push(mixV(p, q, (k - p[2]) / (q[2] - p[2])));
        if (e.length !== 2) continue;
        const y = k * DH, r = e.map((v) => { const g = Math.hypot(v[3], v[4]) || 1; return [-v[3] / g, -v[4] / g]; });
        const o = nv;
        for (let q = 0; q < 2; q++) {
          const [x, z] = e[q], [nx, nz] = r[q], ao = e[q][5];
          vert(x, y, z, nx * 0.4, 0.92, nz * 0.4, ao, k, -1);
          vert(x + nx * BEVEL, y - BEVEL, z + nz * BEVEL, nx * 0.92, 0.4, nz * 0.92, ao, k, -1);
          vert(x + nx * BEVEL, y - DH, z + nz * BEVEL, nx, 0, nz, ao * 0.5, k, -1);
        }
        idx.push(o, o + 1, o + 4, o, o + 4, o + 3, o + 1, o + 2, o + 5, o + 1, o + 5, o + 4);
      }
    };
    const g = (i, j) => { const k = i * nT + j; return [X[k], Z[k], H[k], GX[k], GZ[k], AO[k], k]; };
    const i1 = Math.min(nS - 1, i0 + CHUNK);
    for (let i = i0; i < i1; i++) for (let j = 0; j < nT - 1; j++) {
      const a = g(i, j), b = g(i + 1, j), c = g(i + 1, j + 1), d = g(i, j + 1);
      if (Math.max(a[2], b[2], c[2], d[2]) < -12) continue;
      if ((i + j) & 1) { tri(a, b, c); tri(a, c, d); } else { tri(a, b, d); tri(b, c, d); }
    }
    chunks.push({ s0: S0 + i0 * DS, s1: S0 + i1 * DS, vertices: new Uint8Array(buf, 0, nv * 24), indices: new Uint32Array(idx), count: idx.length });
  }
  const level = (s, t) => { const f = path.at(s); return Math.floor(height(s, t, f.x + f.rx * t, f.z + f.rz * t) / DH + 0.0007) * DH; };
  return { chunks, level };
}
