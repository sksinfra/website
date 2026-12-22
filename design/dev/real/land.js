/*
 * The land: one alignment and the country it crosses, out to the horizon.
 *
 * Everything is placed in road coordinates: s, metres along the alignment, and t, metres to the right of it.
 * The ground is one height function. A fine mesh follows the road, a coarse one carries the land to the hills.
 */
import { TAU, clamp, curve, lerp, noise, smooth } from './math.js';

export const S0 = -640, S1 = 6900, STEP = 4;
export const HW = 18;         // half the width of the road's formation
export const EDGE = 420;      // where the fine mesh hands over to the coarse one

/* Places along the alignment that the ground, the structures and the camera share. */
export const AT = {
  valley: [420, 1190], pylons: [560, 800, 1040], gorge: 806,
  cut: 1335, cross: 1700,
  town: [2090, 2520],
  river: 2800, piers: [2680, 2800, 2920], abut: [2618, 2982], under: 3008,
  rail: [3040, 3760],
  water: [3790, 4130],
  power: [4230, 4760],
  plots: [4930, 5480],
};
export const RIVER_Y = -2.2, GORGE_Y = -57;

export const road = curve([
  [S0, 63], [0, 62], [300, 61], [1200, 60], [1560, 59], [1900, 55], [2150, 40], [2420, 37], [2620, 42], [2800, 45],
  [2980, 42], [3150, 34], [3400, 31], [3780, 28], [4050, 28], [4350, 38], [4560, 40], [4900, 25], [5200, 21], [S1, 20],
]);

/* ---- the alignment ---- */
const heading = (s) => 0.30 * Math.sin(TAU * (s - 120) / 1950) + 0.09 * Math.sin(TAU * s / 1010 + 1.3);

export const path = (() => {
  const n = Math.floor((S1 - S0) / STEP) + 1, p = new Float32Array(n * 4);           // x, y, z, heading
  let x = 0, z = -S0;
  for (let i = 0; i < n; i++) {
    const s = S0 + i * STEP;
    p.set([x, road(s), z, heading(s)], i * 4);
    const h = heading(s + STEP / 2);
    x += Math.sin(h) * STEP; z -= Math.cos(h) * STEP;
  }
  /** The point at s, t (y is the road's own level there), with the direction of travel and the direction to the right. */
  const at = (s, t = 0) => {
    const f = clamp((s - S0) / STEP, 0, n - 1.001), i = Math.floor(f), k = f - i, a = i * 4, over = s < S0 ? s - S0 : s > S1 ? s - S1 : 0;
    const h = lerp(p[a + 3], p[a + 7], k), tx = Math.sin(h), tz = -Math.cos(h);
    return { x: lerp(p[a], p[a + 4], k) - tz * t + tx * over, y: road(s), z: lerp(p[a + 2], p[a + 6], k) + tx * t + tz * over, tx, tz, rx: -tz, rz: tx, h };
  };
  /** The road coordinates of a place on the map. Far from the road they only say roughly where it is. */
  const find = (x, z) => {
    let a = 0, b = n - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (p[m * 4 + 2] > z) a = m; else b = m; }
    const s0 = z > p[2] ? S0 - (z - p[2]) : z < p[(n - 1) * 4 + 2] ? S1 + (p[(n - 1) * 4 + 2] - z) : S0 + a * STEP;
    let f = at(s0), t0 = x - f.x, s = s0, t = t0;
    if (Math.abs(t0) < 620) {
      for (let i = 0; i < 9; i++) { f = at(s); s += (x - f.x) * f.tx + (z - f.z) * f.tz; }
      f = at(s); t = (x - f.x) * f.rx + (z - f.z) * f.rz;
      const k = smooth(470, 620, Math.abs(t0)); s = lerp(s, s0, k); t = lerp(t, t0, k);
    }
    return { s, t };
  };
  return { n, data: p, at, find };
})();

/* ---- the rivers: each crosses under its bridge and winds away on both sides ---- */
const stream = (mouth, bend) => ({
  far: (x, z) => { const dx = x - mouth.x, dz = z - mouth.z, q = dx * mouth.rx + dz * mouth.rz; return Math.abs(dx * mouth.tx + dz * mouth.tz - bend(q)); },
  along: (x, z) => (x - mouth.x) * mouth.rx + (z - mouth.z) * mouth.rz,
  at: (q) => { const b = bend(q); return [mouth.x + mouth.rx * q + mouth.tx * b, mouth.z + mouth.rz * q + mouth.tz * b]; },
});
export const river = stream(path.at(AT.river), (q) => 46 * Math.sin(q / 120) * (1 - smooth(260, 900, Math.abs(q))) + (250 * Math.sin(q / 1150) + 60 * Math.sin(q / 390)) * smooth(260, 2000, Math.abs(q)));
export const gorge = stream(path.at(AT.gorge), (q) => 26 * Math.sin(q / 150) + 0.44 * Math.max(0, -q - 90) - 0.00016 * Math.max(0, -q - 520) ** 2 + 0.10 * Math.max(0, q - 200));

/* ---- the ground ---- */
const plain = curve([
  [S0, 54], [0, 52], [400, 50], [1200, 50], [1335, 58], [1500, 55], [1950, 51], [2120, 33], [2600, 31], [2990, 28],
  [3300, 26], [3700, 21], [4150, 21], [4400, 30], [4600, 32], [4880, 16], [5500, 15], [5900, 17], [S1, 18],
]);
const relief = curve([
  [S0, 95], [0, 110], [500, 120], [1200, 110], [1450, 90], [1700, 40], [2100, 24], [2400, 20], [2800, 40], [3100, 20],
  [3700, 16], [4000, 26], [4350, 92], [4650, 88], [4950, 14], [5450, 14], [5800, 30], [S1, 40],
]);
const hills = (x, z) => 0.6 * noise(x / 330 + 7.3, z / 330 + 2.1) + 0.28 * noise(x / 150 + 31, z / 150 + 11) + 0.12 * noise(x / 66 + 3, z / 66 + 71);
const ridge = (x, z) => { let h = 0, a = 0.55, f = 1 / 2300, w = 1; for (let i = 0; i < 5; i++) { const q = 2 * noise(x * f + i * 17.3 + 40, z * f + i * 9.1 + 60) - 1, n = 1.06 - Math.sqrt(q * q + 0.02), v = n * n * w; h += v * a; w = clamp(v * 1.7); a *= 0.48; f *= 2.13; } return h; };
/* Sandstone country: flat-topped hills that end in cliffs, a second step on the largest, and gullies cut into the plain below. */
const tops = (x, z) => 0.70 * noise(x / 690 + 21.3, z / 690 + 8.8) + 0.21 * noise(x / 230 + 4.1, z / 230 + 33.7) + 0.09 * noise(x / 74 + 9.4, z / 74 + 2.6);
const mesa = (x, z) => { const q = tops(x, z), a = 46 + 58 * noise(x / 1500 + 3.7, z / 1500 + 15.1); return a * (smooth(0.545, 0.585, q) + 0.52 * smooth(0.635, 0.665, q)) + 26 * smooth(0.44, 0.56, q); };
const gully = (x, z) => { const a = Math.abs(2 * noise(x / 310 + 5.2, z / 310 + 11.9) - 1), b = Math.abs(2 * noise(x / 104 + 61.3, z / 104 + 27.7) - 1), w = 1 - smooth(0.0, 0.34, a); return 15 * (1 - smooth(0.02, 0.15, a)) + 8 * w * (1 - smooth(0.0, 0.24, b)); };
/** Where that country lies: everywhere past the opening valley, a little way back from the road. */
const rugged = (s, at) => smooth(1430, 1900, s) * smooth(120, 330, at);
const zone = (s, t, a, b, l, r, f) => smooth(a - f, a, s) * (1 - smooth(b, b + f, s)) * smooth(l - f, l, t) * (1 - smooth(r, r + f, t));
/** How hilly the country is at s: the start is upland, the middle a plain, with one more range before the end. */
const upland = (s) => 1 - smooth(1250, 2300, s) + 0.42 * smooth(3950, 4350, s) * (1 - smooth(4650, 5050, s));

/* the interchange: how far the lanes of its ramps reach out beside the main road, and the cutting in which the cross road goes on through the hills */
export const JOINS = { loop: 59, off: 268, run: 34, end: 388 };
export const lane = (s) => { const d = Math.abs(s - AT.cross); return d <= JOINS.loop ? 24.9 : d >= JOINS.off && d <= JOINS.end ? lerp(24.9, 16.4, clamp((d - JOINS.off - JOINS.run) / (JOINS.end - JOINS.off - JOINS.run))) : 0; };
export const climb = (u) => (u > 270 ? 0.05 * (u - 270) ** 2 / (u - 230) : 0) - 3.4;             // the cross road's height against the main one, u metres out

/** The ground's height at a place, given both its road coordinates and its map coordinates. */
export function height(s, t, x, z) {
  const u = Math.abs(t), o = Math.abs(s - AT.cross), h = ground(s, t, x, z, u < 200 && o < 400 ? Math.max(0, lane(s) - 16.4) : 0);
  return u > 285 && u < 440 && o < 90 ? Math.min(h, road(AT.cross) + climb(u) - 1.3 + 1.9 * Math.max(0, o - lerp(21, 13.5, clamp((u - 270) / 60)))) : h;
}
/** The same before the interchange was dug: what the planting goes by. */
export const natural = (s, t, x, z) => ground(s, t, x, z, 0);
function ground(s, t, x, z, extra) {
  const at = Math.abs(t), n = hills(x, z), yr = road(s) - 4.4, tt = clamp(t, -700, 700), up = upland(s);
  let h = plain(s) + relief(s) * (n - 0.3) * 1.25 * smooth(16, 250, at) * (1 - 0.5 * smooth(700, 1800, at) * (1 - up)) + 7 * (noise(x / 58, z / 58) - 0.5) * smooth(26, 80, at);

  // the ranges in the distance
  const far = Math.max(up * smooth(520, 3000, at), 0.34 * smooth(3000, 6400, at), 0.42 * smooth(7600, 11800, s), 0.5 * smooth(-1500, -5000, s));
  if (far > 0) h += far * 560 * Math.pow(ridge(x, z), 1.25);

  const dry = rugged(s, at);
  if (dry > 0) h += dry * (mesa(x, z) * lerp(0.46, 1, smooth(300, 1000, at)) - gully(x, z) * (1 - smooth(0.50, 0.56, tops(x, z))));

  // the ridge the expressway cuts through
  h += Math.exp(-(((s - AT.cut - tt * 0.22) / 92) ** 2)) * (50 + 22 * noise(t / 80 + 5, 1.7)) * (1 - 0.7 * smooth(420, 1200, at));

  // the valley under the viaduct: open to the left, its floor lost below the mist
  const a = AT.valley[0] + (tt < 0 ? tt * 0.85 : tt * 0.3), b = AT.valley[1] + (tt < 0 ? -tt * 0.62 : -tt * 0.1);
  const v = smooth(a - 50, a + 170, s) * (1 - smooth(b - 170, b + 50, s)) * (1 - smooth(900, 2600, at));
  h = lerp(h, -48 + 104 * Math.pow(n, 1.5) * smooth(30, 200, at), v);
  if (v > 0) {                                                // and the wide water at the bottom of it
    const g = gorge.far(x, z) + 46 * (noise(x / 120 + 9, z / 120 + 4) - 0.5) + 14 * (noise(x / 30, z / 30) - 0.5), k = (1 - smooth(104, 230, g)) * v;
    h = lerp(h, lerp(-74, GORGE_Y + 3.4, smooth(84, 128, g)), k);
  }

  // the river: a wide bed with shoals, and terraces above it
  const d = river.far(x, z), w = 1 - smooth(74, 176, d), wide = 1 - smooth(150, 620, d);
  h = lerp(h, Math.min(h, 14 + 10 * n), wide * smooth(60, 260, at) * 0.8);
  h = lerp(h, lerp(-9, -0.6, smooth(40, 74, d + 34 * (noise(x / 70 + 3, z / 70) - 0.5))), w);

  // level ground for the interchange, the town, the water works and the plots
  h = lerp(h, road(s) - 4.6, zone(s, t, 1455, 1950, -285, 285, 60) * smooth(HW, HW + 10, at));
  h = lerp(h, 33.2, zone(s, t, AT.town[0], AT.town[1], 46, 330, 46));
  h = lerp(h, 21.2, zone(s, t, AT.water[0], AT.water[1], 30, 270, 40));
  h = lerp(h, 15.2, zone(s, t, AT.plots[0] - 20, AT.plots[1] + 20, -330, 330, 60));

  // cut and fill: the ground meets the formation at an honest slope, except where a structure carries the road
  const railway = smooth(AT.rail[0] - 40, AT.rail[0] + 30, s) * (1 - smooth(AT.rail[1] - 30, AT.rail[1] + 40, s));
  const half = HW + 3 + extra + (t < 0 ? 46 * railway : 0), e = Math.max(0, at - half);
  const steep = lerp(0.62, 1.9, Math.exp(-(((s - AT.cut) / 150) ** 2)));
  const out = at < 700 ? lerp(clamp(h, yr - e * 0.6, yr + e * steep), h, Math.max(v, w, smooth(420, 700, at))) : h;
  // the way in to the underpass, dug out of the embankment
  return t > 24 && t < 130 && Math.abs(s - AT.under) < 12 ? lerp(out, road(AT.under) - 13.9, smooth(24, 27, t) * (1 - smooth(84, 130, t)) * (1 - smooth(6.5, 11.5, Math.abs(s - AT.under)))) : out;
}
export const groundAt = (s, t) => { const f = path.at(s, t); return height(s, t, f.x, f.z); };

/** What covers the ground: how much of it is tilled, wooded, bare earth or river sand (0 to 1 each). */
export function cover(s, t, x, z, h, slope) {
  const at = Math.abs(t), d = river.far(x, z), up = upland(s), tt = clamp(t, -700, 700);
  const a = AT.valley[0] + (tt < 0 ? tt * 0.85 : tt * 0.3), b = AT.valley[1] + (tt < 0 ? -tt * 0.62 : -tt * 0.1);
  const valley = smooth(a - 90, a + 120, s) * (1 - smooth(b - 120, b + 90, s)) * (1 - smooth(900, 2600, at));
  const built = Math.max(zone(s, t, AT.town[0] - 10, AT.town[1] + 10, 44, 330, 26), zone(s, t, AT.water[0], AT.water[1], 36, 250, 20), zone(s, t, AT.plots[0] - 10, AT.plots[1] + 10, -326, 326, 22), zone(s, t, 1470, 1930, -230, 230, 40), zone(s, t, AT.under - 36, AT.under + 30, 24, 96, 26));
  const wildness = noise(x / 420 + 12, z / 420 + 5) * 0.7 + noise(x / 150 + 2, z / 150 + 9) * 0.3;
  const sand = Math.max((1 - smooth(96, 150, d)) * (1 - smooth(4, 11, h)), valley * (1 - smooth(GORGE_Y + 2, GORGE_Y + 7, h)) * 0.9);
  const steepness = smooth(0.10, 0.19, slope);
  const crop = clamp((1 - steepness) * (1 - smooth(0.35, 0.75, up + (wildness - 0.5) * 0.9)) * (1 - valley) * (1 - built) * smooth(140, 215, d) * smooth(36, 54, at)) * lerp(1, smooth(0.66, 0.74, noise(x / 610 + 33, z / 610 + 19) + 0.10 * noise(x / 170, z / 170)) * 0, smooth(1250, 1700, s));
  const wood = clamp(smooth(0.42, 0.62, wildness + 0.16 * up + 0.1 * valley - 0.12) * Math.max(up, valley, 0.25 * smooth(0.1, 0.2, slope), 0.62 * smooth(1430, 1900, s)) * (1 - built) * smooth(120, 170, d) * (1 - 0.0 * crop));
  const works = 1 - smooth(HW + 8, HW + 30, at), bare = Math.max(works * 0.9, built * (0.16 + 0.3 * smooth(0.45, 0.7, wildness)), smooth(0.62, 0.95, slope) * (1 - smooth(60, 150, at)), 0.85 * smooth(1430, 1900, s) * smooth(0.50, 0.68, noise(x / 88 + 41, z / 88 + 6) * 0.6 + noise(x / 310 + 2, z / 310 + 57) * 0.4) * (1 - built));
  return [crop, wood, clamp(bare), sand, built, valley];
}

/* ---- meshes ---- */
const ROWS = (() => {
  const half = [0, 10, 17, 21, 24, 27, 30, 34, 38, 43, 49, 56, 64, 72, 81, 91, 102, 113, 125, 138, 152, 166, 181, 197, 213, 230, 247, 265, 283, 302, 321, 340, 360, 380, 400, 424];
  return [...half.slice(1).reverse().map((v) => -v), ...half];
})();
const DS = 6, CHUNK = 50, STRIDE = 28;
const byte = (v) => Math.round(clamp(v) * 255), sbyte = (v) => Math.round(clamp(v, -1, 1) * 127) & 255;

export function buildLand() {
  const chunks = [];
  /* the fine mesh, in road coordinates */
  {
    const nS = Math.floor((S1 - S0) / DS) + 1, nT = ROWS.length, N = nS * nT;
    const X = new Float32Array(N), Z = new Float32Array(N), H = new Float32Array(N);
    for (let i = 0; i < nS; i++) {
      const s = S0 + i * DS, f = path.at(s);
      for (let j = 0; j < nT; j++) {
        const k = i * nT + j, t = ROWS[j];
        X[k] = f.x + f.rx * t; Z[k] = f.z + f.rz * t;
        H[k] = height(s, t, X[k], Z[k]) - 12 * smooth(400, 424, Math.abs(t));
      }
    }
    const hAt = (i, j) => H[clamp(i, 0, nS - 1) * nT + clamp(j, 0, nT - 1)];
    const buf = new ArrayBuffer(N * STRIDE), F = new Float32Array(buf), B = new Uint8Array(buf), reach = [12, 26, 52, 95, 165];
    const near = ROWS.map((t) => [0, 1, 2, 3, 4, 5, 6, 7].map((q) => reach.map((r) => { const ti = t + Math.sin(q * TAU / 8) * r; let jj = 0; while (jj < nT - 1 && ROWS[jj] < ti) jj++; return jj; })));
    for (let i = 0; i < nS; i++) {
      const s = S0 + i * DS, f = path.at(s);
      for (let j = 0; j < nT; j++) {
        const k = i * nT + j, j0 = Math.max(0, j - 1), j1 = Math.min(nT - 1, j + 1);
        const ds = (hAt(i + 1, j) - hAt(i - 1, j)) / (2 * DS), dt = (H[i * nT + j1] - H[i * nT + j0]) / (ROWS[j1] - ROWS[j0]);
        const gx = f.tx * ds + f.rx * dt, gz = f.tz * ds + f.rz * dt, l = Math.hypot(gx, 1, gz);
        let sum = 0;                                          // how much sky a point sees, from the highest ground in eight directions
        for (let q = 0; q < 8; q++) {
          let top = 0; const ca = Math.cos(q * TAU / 8);
          for (let r = 0; r < reach.length; r++) top = Math.max(top, (hAt(i + Math.round(ca * reach[r] / DS), near[j][q][r]) - H[k]) / reach[r]);
          sum += top / Math.sqrt(1 + top * top);
        }
        const c = cover(s, ROWS[j], X[k], Z[k], H[k], Math.hypot(gx, gz)), o = k * STRIDE;
        F.set([X[k], H[k], Z[k]], k * 7);
        B.set([sbyte(-gx / l), sbyte(1 / l), sbyte(-gz / l), byte(clamp(1 - sum / 8 * 1.2, 0.2, 1)) >> 1, byte(c[0]), byte(c[1]), byte(c[2]), byte(c[3])], o + 12);
        F[k * 7 + 5] = s; F[k * 7 + 6] = ROWS[j];
      }
    }
    for (let i0 = 0; i0 < nS - 1; i0 += CHUNK) {
      const i1 = Math.min(nS - 1, i0 + CHUNK), idx = [];
      for (let i = i0; i < i1; i++) for (let j = 0; j < nT - 1; j++) {
        const a = (i - i0) * nT + j, b = a + nT, c = b + 1, d = a + 1;
        if ((i + j) & 1) idx.push(a, d, c, a, c, b); else idx.push(a, d, b, d, c, b);
      }
      chunks.push({ s0: S0 + i0 * DS, s1: S0 + i1 * DS, vertices: new Uint8Array(buf, i0 * nT * STRIDE, (i1 - i0 + 1) * nT * STRIDE), indices: new Uint16Array(idx), count: idx.length });
    }
  }
  /* the coarse mesh, on the map, out to the hills */
  const xs = [], zs = [];
  for (let x = -960; x <= 960; x += 40) xs.push(x);
  for (let x = 960, d = 46; x < 9000; d *= 1.13) { x += d; xs.push(x); xs.unshift(-x); }
  for (let z = 700; z > -7400; z -= 44) zs.push(z);
  for (let z = zs[zs.length - 1], d = 50; z > -16500; d *= 1.09) { z -= d; zs.push(z); }
  for (let z = zs[0], d = 60; z < 4200; d *= 1.2) { z += d; zs.unshift(z); }
  const nX = xs.length, nZ = zs.length, H = new Float32Array(nX * nZ), ST = new Float32Array(nX * nZ * 2);
  for (let j = 0; j < nZ; j++) for (let i = 0; i < nX; i++) {
    const { s, t } = path.find(xs[i], zs[j]), k = j * nX + i;
    H[k] = height(s, t, xs[i], zs[j]) - (s > S0 && s < S1 ? 34 * (1 - smooth(330, 400, Math.abs(t))) : 0);
    if (Math.abs(s - AT.cross) < 110 && Math.abs(t) > 270 && Math.abs(t) < 430) for (let a = -40; a <= 40; a += 20) for (let b = -40; b <= 40; b += 20) if (Math.abs(t + b) < 424) H[k] = Math.min(H[k], groundAt(s + a, t + b) - 5);      // under the cutting of the cross road
    ST[k * 2] = s; ST[k * 2 + 1] = t;
  }
  const buf = new ArrayBuffer(nX * nZ * STRIDE), F = new Float32Array(buf), B = new Uint8Array(buf), rows = [];
  for (let j = 0; j < nZ; j++) for (let i = 0; i < nX; i++) {
    const k = j * nX + i, i0 = Math.max(0, i - 1), i1 = Math.min(nX - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nZ - 1, j + 1);
    const gx = (H[j * nX + i1] - H[j * nX + i0]) / (xs[i1] - xs[i0]), gz = (H[j1 * nX + i] - H[j0 * nX + i]) / (zs[j1] - zs[j0]), l = Math.hypot(gx, 1, gz), s = ST[k * 2], t = ST[k * 2 + 1];
    const c = cover(s, t, xs[i], zs[j], H[k], Math.hypot(gx, gz)), dip = ((H[j * nX + i1] + H[j * nX + i0] + H[j1 * nX + i] + H[j0 * nX + i]) / 4 - H[k]) / (xs[i1] - xs[i0]);
    F.set([xs[i], H[k], zs[j]], k * 7);
    B.set([sbyte(-gx / l), sbyte(1 / l), sbyte(-gz / l), byte(clamp(0.92 - dip * 2.4, 0.3, 1)) >> 1, byte(c[0]), byte(c[1]), byte(c[2]), byte(c[3])], k * STRIDE + 12);
    F[k * 7 + 5] = s; F[k * 7 + 6] = 1000 * Math.sign(t || 1);
  }
  const strip = 24;                                           // in strips along the road, so only what is ahead is drawn
  for (let j0 = 0; j0 < nZ - 1; j0 += strip) {
    const j1 = Math.min(nZ - 1, j0 + strip), idx = [];
    for (let j = j0; j < j1; j++) for (let i = 0; i < nX - 1; i++) { const a = j * nX + i, b = a + nX; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    rows.push({ z0: zs[j0], z1: zs[j1], indices: new Uint32Array(idx), count: idx.length });
  }
  /** The coarse mesh's own surface at a place, so what stands on it touches it. */
  const spot = (list, v, down) => { let a = 0, b = list.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (down ? list[m] > v : list[m] < v) a = m; else b = m; } return a; };
  const surface = (x, z) => {
    const i = spot(xs, x, false), j = spot(zs, z, true), u = clamp((x - xs[i]) / (xs[i + 1] - xs[i])), w = clamp((z - zs[j]) / (zs[j + 1] - zs[j])), a = H[j * nX + i], b = H[(j + 1) * nX + i], c = H[j * nX + i + 1], d = H[(j + 1) * nX + i + 1];
    return u + w < 1 ? a + (c - a) * u + (b - a) * w : d + (b - d) * (1 - u) + (c - d) * (1 - w);
  };
  return { chunks, far: { vertices: new Uint8Array(buf), rows }, level: groundAt, surface };
}

/** A river's surface, as a strip of [x, z, across, distance along]. */
export function waterStrip(line, from, to, half) {
  const v = [], idx = []; let run = 0, last = null;
  for (let q = from; q <= to; q += Math.abs(q) < 700 ? 20 : 60) {
    const a = line.at(q - 4), b = line.at(q + 4), p = line.at(q), l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    if (last) run += Math.hypot(p[0] - last[0], p[1] - last[1]);
    last = p;
    const o = v.length / 4;
    for (const w of [-half, half]) v.push(p[0] + n[0] * w, p[1] + n[1] * w, w, run);
    if (o) idx.push(o - 2, o - 1, o + 1, o - 2, o + 1, o);
  }
  return { vertices: new Float32Array(v), indices: new Uint16Array(idx), count: idx.length };
}
