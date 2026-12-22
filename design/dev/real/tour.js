/*
 * The day's drive: where the camera stands, what the sky is doing and how far the road has been laid, for every moment on
 * the clock. Positions are in road coordinates: s along the alignment, r to the right of it, u above it.
 */
import { clamp, curve, lerp, smooth } from './math.js';

/* ---- the light through the day: a photographed sky, where its sun stands on the compass, and what the sun and the film do ---- */
export const SKY = { dawn: 'qwantani_sunrise', gold: 'kloppenheim_06', day: 'kloofendal_48d_partly_cloudy', soft: 'evening_road_01', dusk: 'belfast_sunset', clear: 'table_mountain_1' };
export const DAY = [
  /* 0 early      */ { sky: SKY.clear, az: -100, el: 24, sun: [2.8, 2.15, 1.42], sky_k: 1.0, amb: 0.78, expo: 0.98, warm: 0.02, haze: 0.00010, blue: 0.75, tint: [0.96, 0.98, 1.0], night: 0 },
  /* 1 morning    */ { sky: SKY.clear, az: -96, el: 33, sun: [2.8, 2.28, 1.62], sky_k: 1.0, amb: 0.76, expo: 0.95, warm: 0.01, haze: 0.00009, blue: 0.8, tint: [0.94, 0.98, 1.0], night: 0 },
  /* 2 midday     */ { sky: SKY.clear, az: -70, el: 46, sun: [2.8, 2.44, 1.90], sky_k: 1.0, amb: 0.74, expo: 0.92, warm: 0.0, haze: 0.00008, blue: 0.85, tint: [0.92, 0.97, 1.0], night: 0 },
  /* 3 late gold  */ { sky: SKY.gold, az: 40, el: 8, sun: [2.7, 1.52, 0.68], sky_k: 0.95, amb: 0.76, expo: 0.98, warm: 0.05, haze: 0.00012, blue: 0.6, tint: [1.0, 0.96, 0.90], night: 0.04 },
  /* 4 dusk       */ { sky: SKY.dusk, az: 24, el: 1.5, sun: [0.34, 0.16, 0.12], sky_k: 0.52, amb: 0.52, expo: 1.05, warm: -0.04, haze: 0.00011, blue: 0.7, tint: [0.72, 0.80, 1.06], night: 0.85 },
  /* 5 night      */ { sky: SKY.dusk, az: 24, el: 24, sun: [0.045, 0.065, 0.11], sky_k: 0.10, amb: 0.12, expo: 1.25, warm: -0.10, haze: 0.00012, blue: 0.6, tint: [0.62, 0.85, 1.35], night: 1 },
];

/* c: clock · f: front of the laid road · camera s r u → target s r u · dx: lens slid sideways · fov · h: hour (row above) · mist: top, density · near and far shadow reach · focus */
const KEYS = [
  { c: 0.00, f: 1290, s: 150, r: 118, u: 78, ls: 640, lr: -40, lu: 14, dx: 0.0, fov: 30, h: 0, mt: -44, md: 0.004, sa: 130, sh: 620, fo: 420 },
  { c: 0.42, f: 1310, s: 600, r: 95, u: 10, ls: 860, lr: -60, lu: 46, dx: 0.38, fov: 46, h: 0.45, mt: -44, md: 0.004, sa: 110, sh: 520, fo: 260 },
  { c: 0.72, f: 1600, s: 860, r: 60, u: 70, ls: 1250, lr: 0, lu: 10, dx: 0.40, fov: 38, h: 0.8, mt: -44, md: 0.004, sa: 120, sh: 520, fo: 300 },
  { c: 1.00, f: 1990, s: 1420, r: -165, u: 150, ls: 1720, lr: 0, lu: -4, dx: 0.32, fov: 34, h: 1.1, mt: -40, md: 0.012, sa: 170, sh: 460, fo: 340 },
  { c: 2.00, f: 2590, s: 2065, r: -120, u: 88, ls: 2340, lr: 84, lu: -4, dx: 0.14, fov: 34, h: 1.6, mt: -40, md: 0.012, sa: 150, sh: 460, fo: 300 },
  { c: 2.84, f: 2614, s: 2706, r: 150, u: 37, ls: 2856, lr: 0, lu: -22, dx: 0.40, fov: 42, h: 2.0, mt: -40, md: 0.012, sa: 130, sh: 420, fo: 220 },
  { c: 3.00, f: 2616, s: 2722, r: 150, u: 36, ls: 2864, lr: 0, lu: -22, dx: 0.40, fov: 42, h: 2.05, mt: -40, md: 0.012, sa: 130, sh: 420, fo: 220 },
  { c: 4.00, f: 3560, s: 3290, r: -64, u: 27, ls: 3440, lr: -46, lu: -4, dx: 0.20, fov: 36, h: 2.4, mt: -40, md: 0.012, sa: 90, sh: 380, fo: 150 },
  { c: 5.00, f: 4080, s: 3720, r: -34, u: 96, ls: 3950, lr: 100, lu: -6, dx: 0.12, fov: 34, h: 2.7, mt: -40, md: 0.012, sa: 130, sh: 420, fo: 260 },
  { c: 6.00, f: 4700, s: 4235, r: -136, u: 31, ls: 4500, lr: -18, lu: 26, dx: 0.20, fov: 35, h: 3.0, mt: -40, md: 0.012, sa: 130, sh: 560, fo: 230 },
  { c: 6.34, f: 5000, s: 4425, r: -122, u: 98, ls: 4740, lr: 12, lu: 8, dx: 0.18, fov: 36, h: 3.3, mt: -40, md: 0.012, sa: 130, sh: 560, fo: 280 },
  { c: 7.00, f: 5560, s: 4830, r: -96, u: 98, ls: 5170, lr: 50, lu: -8, dx: 0.16, fov: 36, h: 4.0, mt: -40, md: 0.012, sa: 130, sh: 520, fo: 330 },
  { c: 8.00, f: 6900, s: 5510, r: -100, u: 62, ls: 5860, lr: 0, lu: -8, dx: 0.24, fov: 34, h: 4.5, mt: -40, md: 0.012, sa: 130, sh: 460, fo: 330 },
];
const T = {};
for (const k of Object.keys(KEYS[0])) if (k !== 'c') T[k] = curve(KEYS.map((q) => [q.c, q[k]]));
// the front waits at the river while the bridge is built, then crosses in one go
T.f = curve([[0, 1290], [0.5, 1330], [1, 1990], [1.4, 2160], [2, 2560], [2.3, 2606], [2.93, 2612], [3, 2655], [3.06, 2800], [3.18, 2990], [3.45, 3190], [4, 3560], [5, 4080], [6, 4700], [7, 5560], [8, 6900]]);
export const LAST = KEYS[KEYS.length - 1].c;

/** The two skies around hour h, and how far one has given way to the other. */
export function light(h, day = DAY) {
  const i = Math.min(day.length - 2, Math.max(0, Math.floor(h))), k = clamp(h - i), a = day[i], b = day[i + 1], o = { a, b, k, sky: smooth(0.15, 0.85, k) };
  for (const n of ['sky_k', 'amb', 'expo', 'warm', 'haze', 'blue', 'night', 'el', 'az', 'con', 'sat']) o[n] = lerp(a[n] ?? 1, b[n] ?? 1, k);
  for (const n of ['sun', 'tint']) o[n] = a[n].map((v, q) => lerp(v, b[n][q], k));
  return o;
}
export function moment(c) { const o = {}; for (const k in T) o[k] = T[k](c); return o; }
