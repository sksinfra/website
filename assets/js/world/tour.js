/*
 * The day's drive: where the camera stands, where the sun is and how far the road has been laid, for every moment on the
 * clock. Positions are in road coordinates: s along the alignment, r to the right of it, u above it.
 */
import { curve, hex, lerp, mix3 } from './math.js';

/* ---- the light through the day ---- */
const day = (o) => ({ ...o, zen: hex(o.zen), mid: hex(o.mid), hor: hex(o.hor), mist: hex(o.mist), mat: [1, 3, 5].map((i) => parseInt(o.mat.slice(i, i + 2), 16) / 255) });
const LIGHTS = [
  /* 0 first light */ day({ zen: '#7ea6d2', mid: '#bdcfe2', hor: '#f8dcc3', mist: '#f4e8e1', glow: [1.0, 0.55, 0.26], sun: [3.9, 2.55, 1.5], ambT: [0.42, 0.55, 0.82], ambB: [0.36, 0.33, 0.38], night: 0, expo: 0.84, mat: '#f8e9dd' }),
  /* 1 morning     */ day({ zen: '#5f9ad4', mid: '#accde9', hor: '#e9f0f3', mist: '#eef3f6', glow: [0.60, 0.48, 0.30], sun: [3.9, 3.4, 2.75], ambT: [0.34, 0.47, 0.70], ambB: [0.29, 0.31, 0.36], night: 0, expo: 0.80, mat: '#eff4f7' }),
  /* 2 midday      */ day({ zen: '#4a8cd0', mid: '#9cc6ea', hor: '#e2edf4', mist: '#eef4f7', glow: [0.40, 0.36, 0.28], sun: [3.8, 3.5, 3.05], ambT: [0.32, 0.45, 0.68], ambB: [0.28, 0.31, 0.36], night: 0, expo: 0.78, mat: '#eef4f8' }),
  /* 3 late gold   */ day({ zen: '#668bc0', mid: '#dcc7ad', hor: '#ffd08c', mist: '#f9dcb4', glow: [1.0, 0.50, 0.16], sun: [4.3, 2.45, 1.05], ambT: [0.36, 0.45, 0.70], ambB: [0.38, 0.29, 0.24], night: 0.05, expo: 0.82, mat: '#f9e8cf' }),
  /* 4 dusk        */ day({ zen: '#1c2c58', mid: '#6a6596', hor: '#f0a07e', mist: '#8f86a8', glow: [0.75, 0.30, 0.18], sun: [0.95, 0.44, 0.34], ambT: [0.19, 0.25, 0.50], ambB: [0.20, 0.16, 0.22], night: 0.85, expo: 0.95, mat: '#23264f' }),
  /* 5 night       */ day({ zen: '#050c1c', mid: '#0c1a35', hor: '#22355c', mist: '#1b2a49', glow: [0.10, 0.14, 0.26], sun: [0.17, 0.25, 0.44], ambT: [0.050, 0.078, 0.165], ambB: [0.03, 0.04, 0.07], night: 1, expo: 1.05, mat: '#07112a' }),
];

/* c: clock · f: front of the laid road · camera s r u → target s r u · dx: lens slid sideways, to leave room for words · fov · sun: bearing from straight ahead, height · hour (row above) · haze · mist: top, density · shadow radius · focus distance · hold: how far the pointer carries the sun · mat: haze under the words */
const KEYS = [
  { c: 0.00, hold: 0.9, mat: 0.62, f: 1290, s: 150, r: 118, u: 44, ls: 640, lr: -40, lu: 26, dx: 0.0, fov: 30, az: 8, el: 8, h: 0, haze: 0.00040, mt: 16, md: 0.030, sh: 520, fo: 420 },
  { c: 0.42, hold: 0.8, mat: 0.7, f: 1310, s: 600, r: 95, u: 10, ls: 860, lr: -60, lu: 46, dx: 0.38, fov: 46, az: -4, el: 13, h: 0.45, haze: 0.00040, mt: 18, md: 0.028, sh: 440, fo: 260 },
  { c: 0.72, hold: 0.2, mat: 0.7, f: 1600, s: 860, r: 60, u: 70, ls: 1250, lr: 0, lu: 10, dx: 0.40, fov: 38, az: 40, el: 20, h: 0.8, haze: 0.00036, mt: 6, md: 0.026, sh: 460, fo: 300 },
  { c: 1.00, hold: 0, mat: 0.72, f: 1990, s: 1420, r: -165, u: 190, ls: 1720, lr: 0, lu: -4, dx: 0.32, fov: 34, az: 62, el: 27, h: 1.1, haze: 0.00030, mt: -40, md: 0.02, sh: 380, fo: 340 },
  { c: 2.00, hold: 0, mat: 0.78, f: 2590, s: 2065, r: -120, u: 118, ls: 2340, lr: 84, lu: -4, dx: 0.14, fov: 34, az: 74, el: 36, h: 1.7, haze: 0.00034, mt: -30, md: 0.02, sh: 330, fo: 300 },
  { c: 2.84, hold: 0, mat: 0.68, f: 2614, s: 2706, r: 150, u: 37, ls: 2856, lr: 0, lu: -22, dx: 0.40, fov: 42, az: 60, el: 32, h: 2.0, haze: 0.00036, mt: -40, md: 0.02, sh: 300, fo: 220 },
  { c: 3.00, hold: 0, mat: 0.68, f: 2616, s: 2722, r: 150, u: 36, ls: 2864, lr: 0, lu: -22, dx: 0.40, fov: 42, az: 60, el: 32, h: 2.05, haze: 0.00036, mt: -40, md: 0.02, sh: 300, fo: 220 },
  { c: 4.00, hold: 0, mat: 0.6, f: 3560, s: 3290, r: -64, u: 27, ls: 3440, lr: -46, lu: -4, dx: 0.20, fov: 36, az: 40, el: 25, h: 2.5, haze: 0.00046, mt: -40, md: 0.02, sh: 260, fo: 150 },
  { c: 5.00, hold: 0, mat: 0.62, f: 4080, s: 3720, r: -34, u: 116, ls: 3950, lr: 100, lu: -6, dx: 0.12, fov: 34, az: 96, el: 26, h: 2.75, haze: 0.00040, mt: -40, md: 0.02, sh: 280, fo: 260 },
  { c: 6.00, hold: 0.75, mat: 0.62, f: 4700, s: 4235, r: -136, u: 31, ls: 4500, lr: -18, lu: 26, dx: 0.20, fov: 35, az: 30, el: 6, h: 3.1, haze: 0.00044, mt: -20, md: 0.02, sh: 420, fo: 230 },
  { c: 6.34, hold: 0.7, mat: 0.7, f: 5000, s: 4425, r: -122, u: 98, ls: 4740, lr: 12, lu: 8, dx: 0.18, fov: 36, az: 28, el: 5, h: 3.4, haze: 0.00046, mt: -24, md: 0.02, sh: 420, fo: 280 },
  { c: 7.00, hold: 0.6, mat: 0.8, f: 5560, s: 4830, r: -96, u: 108, ls: 5170, lr: 50, lu: -8, dx: 0.16, fov: 36, az: 26, el: 2.5, h: 4.0, haze: 0.0005, mt: -30, md: 0.02, sh: 420, fo: 330 },
  { c: 8.00, hold: 0, mat: 0.55, f: 6900, s: 5510, r: -100, u: 62, ls: 5860, lr: 0, lu: -8, dx: 0.24, fov: 34, az: 10, el: 24, h: 5.0, haze: 0.0006, mt: -4, md: 0.02, sh: 380, fo: 330 },
];

const T = {};
for (const k of Object.keys(KEYS[0])) if (k !== 'c') T[k] = curve(KEYS.map((q) => [q.c, q[k]]));
// the front waits at the river while the bridge is built, then crosses in one go
T.f = curve([[0, 1290], [0.5, 1330], [1, 1990], [1.4, 2160], [2, 2560], [2.3, 2606], [2.93, 2612], [3, 2655], [3.06, 2800], [3.18, 2990], [3.45, 3190], [4, 3560], [5, 4080], [6, 4700], [7, 5560], [8, 6900]]);

export const LAST = KEYS[KEYS.length - 1].c;

export function light(h) {
  const i = Math.min(LIGHTS.length - 2, Math.max(0, Math.floor(h))), k = Math.min(1, Math.max(0, h - i)), a = LIGHTS[i], b = LIGHTS[i + 1], o = {};
  for (const n in a) o[n] = Array.isArray(a[n]) ? mix3(a[n], b[n], k) : lerp(a[n], b[n], k);
  return o;
}

/** Everything about one moment. */
export function moment(c) {
  const o = {};
  for (const k in T) o[k] = T[k](c);
  return o;
}
