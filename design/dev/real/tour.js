/*
 * The day's drive: where the camera stands, what the sky is doing and how far the road has been laid, for every moment on
 * the clock. Positions are in road coordinates: s along the alignment, r to the right of it, u above it.
 */
import { clamp, curve, lerp, smooth } from './math.js';

/* ---- the light through the day: a photographed sky, where its sun stands on the compass, and what the sun and the film do ---- */
export const SKY = { dawn: 'qwantani_sunrise', gold: 'kloppenheim_06', day: 'kloofendal_48d_partly_cloudy', soft: 'evening_road_01', dusk: 'belfast_sunset', clear: 'table_mountain_1' };
/** A colour as it should appear on the screen, turned back into the light that gives it: the film curve, backwards. */
export const paint = (hex) => [1, 3, 5].map((i) => {
  const want = parseInt(hex.slice(i, i + 2), 16) / 255, shown = (v) => { v = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14); v = Math.min(1, v); return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; };
  let a = 0, b = 6; for (let n = 0; n < 40; n++) { const m = (a + b) / 2; if (shown(m) < want) a = m; else b = m; } return (a + b) / 2;
});
/* one row for each stop: the opening, the seven sectors, the road at the end */
export const DAY = [
  /* 0 sunrise     */ { sky: SKY.dawn, az: -66, el: 12.5, sun: [3.1, 2.02, 1.04], sky_k: 1.0, amb: 0.92, expo: 1.0, warm: 0.04, haze: 0.00013, blue: 0.6, tint: [1.03, 0.97, 0.89], night: 0, top: paint('#a3b7b4'), low: paint('#f6dcb2'), wash: 0.55 },
  /* 1 morning     */ { sky: SKY.clear, az: -92, el: 27, sun: [2.95, 2.26, 1.48], sky_k: 1.0, amb: 0.82, expo: 0.97, warm: 0.01, haze: 0.00010, blue: 0.72, tint: [0.98, 0.98, 0.96], night: 0, top: paint('#74a3b6'), low: paint('#f3e3c6'), wash: 0.72 },
  /* 2 midday      */ { sky: SKY.clear, az: -74, el: 40, sun: [2.85, 2.36, 1.72], sky_k: 1.0, amb: 0.78, expo: 0.94, warm: 0.0, haze: 0.00009, blue: 0.8, tint: [0.95, 0.98, 1.0], night: 0, top: paint('#7ea6b4'), low: paint('#eee2ca'), wash: 0.55 },
  /* 3 clouds      */ { sky: SKY.day, az: 34, el: 38, sun: [2.8, 2.30, 1.66], sky_k: 1.0, amb: 0.80, expo: 0.95, warm: 0.0, haze: 0.00009, blue: 0.8, tint: [0.96, 0.98, 1.0], night: 0, top: paint('#7fa4b0'), low: paint('#efe1c6'), wash: 0.42 },
  /* 4 afternoon   */ { sky: SKY.day, az: -112, el: 26, sun: [2.95, 2.10, 1.28], sky_k: 1.0, amb: 0.82, expo: 0.97, warm: 0.02, haze: 0.00010, blue: 0.7, tint: [1.0, 0.98, 0.94], night: 0, top: paint('#86a4a8'), low: paint('#f3dcb4'), wash: 0.45 },
  /* 5 late gold   */ { sky: SKY.gold, az: 48, el: 14, sun: [3.0, 1.84, 0.92], sky_k: 0.98, amb: 0.82, expo: 0.98, warm: 0.04, haze: 0.00012, blue: 0.6, tint: [1.02, 0.96, 0.88], night: 0, top: paint('#93a19c'), low: paint('#f3cf95'), wash: 0.35 },
  /* 6 sunset      */ { sky: SKY.gold, az: 40, el: 7, sun: [2.8, 1.46, 0.60], sky_k: 0.95, amb: 0.78, expo: 0.98, warm: 0.05, haze: 0.00012, blue: 0.6, tint: [1.0, 0.95, 0.88], night: 0.05, top: paint('#7f8f90'), low: paint('#f0b872'), wash: 0.25 },
  /* 7 blue hour   */ { sky: SKY.dusk, az: 30, el: 2.6, sun: [0.92, 0.50, 0.28], sky_k: 0.62, amb: 0.74, expo: 1.10, warm: -0.02, haze: 0.00010, blue: 0.7, tint: [0.74, 0.86, 0.98], night: 0.85, top: paint('#24505f'), low: paint('#e0a468'), wash: 0.74 },
  /* 8 evening     */ { sky: SKY.dusk, az: 24, el: 1.6, sun: [0.50, 0.27, 0.17], sky_k: 0.55, amb: 0.62, expo: 1.10, warm: -0.02, haze: 0.00010, blue: 0.7, tint: [0.70, 0.85, 1.0], night: 1, top: paint('#1d4654'), low: paint('#d79a60'), wash: 0.76 },
  /* the day of the viaduct: 9 before sunrise, 10 morning, 11 midday, 12 late sun, 13 lamps on */
  { sky: SKY.clear, az: -80, el: 9, sun: [0.34, 0.40, 0.46], sky_k: 0.42, amb: 0.42, expo: 1.0, warm: -0.03, haze: 0.00022, blue: 0.5, tint: [0.72, 0.92, 1.0], night: 0.2, top: paint('#2b5260'), low: paint('#8ba7a5'), wash: 0.86 },
  { sky: SKY.clear, az: -84, el: 18, sun: [2.9, 2.06, 1.24], sky_k: 0.95, amb: 0.78, expo: 0.98, warm: 0.02, haze: 0.00013, blue: 0.68, tint: [1.0, 0.98, 0.92], night: 0, top: paint('#7fa7b2'), low: paint('#f4dfba'), wash: 0.72 },
  { sky: SKY.day, az: -70, el: 40, sun: [2.85, 2.36, 1.72], sky_k: 1.0, amb: 0.78, expo: 0.95, warm: 0.0, haze: 0.00009, blue: 0.8, tint: [0.96, 0.98, 1.0], night: 0, top: paint('#78a2b2'), low: paint('#efe2c8'), wash: 0.45 },
  { sky: SKY.gold, az: -58, el: 12, sun: [3.0, 1.72, 0.80], sky_k: 0.95, amb: 0.78, expo: 0.99, warm: 0.05, haze: 0.00012, blue: 0.6, tint: [1.02, 0.95, 0.86], night: 0.1, top: paint('#7f9698'), low: paint('#f3c583'), wash: 0.5 },
  { sky: SKY.dusk, az: -128, el: 5, sun: [1.55, 0.86, 0.46], sky_k: 0.78, amb: 0.95, expo: 1.12, warm: 0.0, haze: 0.00012, blue: 0.7, tint: [0.80, 0.88, 0.98], night: 1, top: paint('#2a5866'), low: paint('#e9b274'), wash: 0.78 },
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
  for (const n of ['sky_k', 'amb', 'expo', 'warm', 'haze', 'blue', 'night', 'el', 'az', 'con', 'sat', 'wash']) o[n] = lerp(a[n] ?? 1, b[n] ?? 1, k);
  for (const n of ['sun', 'tint', 'top', 'low']) o[n] = a[n].map((v, q) => lerp(v, b[n][q], k));
  return o;
}
export function moment(c) { const o = {}; for (const k in T) o[k] = T[k](c); return o; }
