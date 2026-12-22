/*
 * Trees: where each one stands. They are photographs of scanned trees, one flat card each, always turned to the camera
 * and lit as solid things. Single trees near the road, whole groves in the distance.
 */
import { clamp, lerp, noise, rng, smooth } from './math.js';
import { AT, GORGE_Y, HW, S0, S1, cover, height as dug, natural as height, path } from './land.js';
import { FARM, farmToMap, mapToFarm } from './farm.js';

const BIN = 300;
export function plant(land, spots, kinds, taken, cleared) {
  let R = rng(90210); const K = {}, one = [], groves = [], shrubs = [];
  kinds.forEach((k, i) => (K[k.name] = i));
  const tint = () => [116 + R() * 34, 112 + R() * 40];
  const dark = { fir: 62, fir2: 56, pines: 54, neem: 14 };
  const tree = (list, kind, x, y, z, h, s, tn = tint()) => { tn = [tn[0] - (dark[kind] ?? 0) * (tn[0] < 180 ? 1 : 0), tn[1] + (dark[kind] ? 8 : 0)]; const k = kinds[K[kind]]; list.push({ s, z, v: [x, y - 0.03 * h, z, h, s], b: [k.layer + (k.asp === 2 ? (R() < 0.5 ? 0 : 1) : 0), Math.floor(R() * 8), tn[0], tn[1]], kind: K[kind] }); };
  const pick = (up) => { const r = R(); return up > 0.6 && r < 0.3 ? (R() < 0.6 ? 'fir' : 'fir2') : r < 0.55 ? 'neem' : r < 0.82 ? 'olive' : 'acacia'; };
  const tall = { neem: [8, 14], olive: [5, 9], acacia: [6, 10], fir: [11, 20], fir2: [8, 14], bush: [1.6, 3.4], bush2: [1.2, 2.6] };
  const size = (k) => lerp(...tall[k], Math.pow(R(), 1.3));
  const level = (s, t) => { const f = path.at(s, t); return height(s, t, f.x, f.z); }, slopeAt = (s, t, h) => Math.max(Math.abs(level(s + 5, t) - h), Math.abs(level(s, t + 5) - h)) / 5;
  /* open ground where a camera stands or looks past */
  const open = (s, t) => (s > 4180 && s < 4460 && t > -236 && t < -84) || (s > 560 && s < 1010 && t > -760 && t < -470);
  const works = (s, t, m = 0) => open(s, t) || (s > AT.cross - 290 && s < AT.cross + 290 && Math.abs(t) < 300) || (s > AT.town[0] - 20 && s < AT.town[1] + 20 && t > 36 && t < 336) || (s > AT.rail[0] - 70 && s < AT.rail[1] + 70 && t > -112 && t < -22)
    || (s > AT.water[0] - 24 && s < AT.water[1] + 24 && t > 16 && t < 258) || (s > AT.plots[0] - 14 && s < AT.plots[1] + 14 && Math.abs(t) < 332) || (s > 2606 && s < 2994 && Math.abs(t) < 24) || (s > AT.water[0] - 130 && s < AT.water[1] + 180 && t > 26 && t < 40);

  /* along the edges of the fields */
  const reach = (() => { let a = [1e9, 1e9], b = [-1e9, -1e9]; for (const x of [-5600, 5600]) for (const z of [900, -12500]) { const q = mapToFarm(x, z); a = [Math.min(a[0], q[0]), Math.min(a[1], q[1])]; b = [Math.max(b[0], q[0]), Math.max(b[1], q[1])]; } return [Math.floor(a[0]), Math.floor(a[1]), Math.ceil(b[0]), Math.ceil(b[1])]; })();
  for (let j = reach[1]; j < reach[3]; j++) for (let i = reach[0]; i < reach[2]; i++) for (const [u, v, r] of spots) {
    const [x, z] = farmToMap(u, v, i, j);
    if (Math.abs(x) > 5600 || z > 900 || z < -12500) continue;
    const { s, t } = path.find(x, z), at = Math.abs(t), far = at > 760 || s > S1 + 300 || s < S0;
    if (at < 44 || works(s, t) || (far && R() > (at > 2600 ? 0.13 : 0.22))) continue;
    const h = height(s, t, x, z), c = cover(s, t, x, z, h, far ? 0.05 : slopeAt(s, t, h));
    if (c[0] < 0.45) continue;
    if (far) tree(groves, 'grove', x, land.surface(x, z) - 0.5, z, lerp(9, 15, R()), s);
    else { const k = pick(0); tree(one, k, x, h, z, size(k) * lerp(0.8, 1.15, r - 0.65), s); }
  }
  /* woods and scrub on the slopes, and along the river */
  for (let s = S0; s < S1; s += 8.5) for (let t = -418; t < 418; t += 8.5) {
    const ss = s + R() * 8, tt = t + R() * 8, at = Math.abs(tt);
    if (at < HW + 16 || works(ss, tt)) continue;
    const thin = at > 200 ? 0.62 : 0.9, r = R();
    if (r > thin) continue;
    const f = path.at(ss, tt), h = height(ss, tt, f.x, f.z), sl = slopeAt(ss, tt, h), c = cover(ss, tt, f.x, f.z, h, sl), up = 1 - smooth(1250, 2300, ss);
    if ((h < 2 && !(c[5] > 0.5 && h > GORGE_Y + 3)) || sl > 1.05) continue;
    const clump = noise(f.x / 46 + 3, f.z / 46 + 8);
    if (c[1] * lerp(0.6, 1.35, clump) > 0.30 + R() * 0.40) { const k = pick(up); tree(one, k, f.x, h, f.z, size(k), ss); }
    else if (at < 190 && c[0] < 0.4 && c[2] < 0.5 && c[3] < 0.3 && R() < 0.10 + 0.30 * smooth(0.45, 0.8, clump)) tree(shrubs, R() < 0.55 ? 'bush' : 'bush2', f.x, h, f.z, size('bush'), ss);
  }
  /* groves on the hills beyond */
  for (let x = -5200; x < 5200; x += 46) for (let z = 800; z > -9000; z -= 46) {
    const far = Math.abs(x) > 2300; if (far && R() > 0.4) continue;
    const X = x + (R() - 0.5) * 44, Z = z + (R() - 0.5) * 44, { s, t } = path.find(X, Z);
    if (s > S0 && s < S1 && Math.abs(t) < 432) continue;
    const h = height(s, t, X, Z), a1 = path.find(X + 16, Z), a2 = path.find(X, Z + 16), sl = Math.hypot(height(a1.s, a1.t, X + 16, Z) - h, height(a2.s, a2.t, X, Z + 16) - h) / 16, c = cover(s, t, X, Z, h, 0.2);
    if ((h < 3 && !(c[5] > 0.5 && h > GORGE_Y + 3)) || sl > 0.5 || c[1] < 0.3 + R() * 0.35) continue;
    tree(groves, R() < 0.32 * (1 - smooth(1250, 2300, s)) ? 'pines' : 'grove', X, land.surface(X, Z) - 0.8, Z, lerp(10, 17, R()), s);
  }
  /* the avenue along the road, and the planted median */
  for (let s = S0 + 40; s < S1 - 40; s += 10.5) for (const m of [-1, 1]) {
    const t = m * (HW + 15.5 + R() * 1.5);
    if (works(s, t) || (s > AT.valley[0] - 110 && s < AT.valley[1] + 70) || Math.abs(s - AT.cut) < 150 || (s > 2560 && s < 3040) || R() < 0.14 || (s > AT.power[0] - 60 && s < AT.power[1] - 200)) continue;
    const f = path.at(s, t), h = height(s, t, f.x, f.z), k = R() < 0.6 ? 'olive' : 'neem';
    tree(one, k, f.x, h, f.z, lerp(4.6, 7.4, R()), s);
  }
  /* planting between the works: the loops of the interchange, the town, the water works and the plots */
  const inside = (a, b, l, r, step, chance, put) => { for (let s = a; s < b; s += step) for (let t = l; t < r; t += step) { if (R() > chance) continue; const f = path.at(s + R() * step, t + R() * step), q = path.find(f.x, f.z); if (Math.abs(q.t) < HW + 10 || taken(f.x, f.z)) continue; put(f.x, height(q.s, q.t, f.x, f.z), f.z, q.s); } };
  inside(AT.cross - 262, AT.cross + 262, -282, 282, 9, 0.30, (x, y, z, s) => { const g = noise(x / 40 + 7, z / 40); if (g > 0.52) tree(one, R() < 0.5 ? 'olive' : 'neem', x, y, z, 4.5 + R() * 5, s); else if (R() < 0.75) tree(shrubs, R() < 0.5 ? 'bush' : 'bush2', x, y, z, size('bush'), s); });
  R = rng(-467135279);                  // each part has its own dice, so that a change in one leaves the others as they are
  inside(AT.town[0] - 6, AT.town[1] + 6, 40, 330, 7, 0.42, (x, y, z, s) => tree(one, R() < 0.55 ? 'neem' : 'olive', x, y, z, 5 + R() * 5, s));
  inside(AT.water[0] - 10, AT.water[1] + 14, 44, 256, 9, 0.22, (x, y, z, s) => { if (R() < 0.55) tree(one, R() < 0.5 ? 'olive' : 'neem', x, y, z, 4 + R() * 4, s); else tree(shrubs, 'bush', x, y, z, size('bush'), s); });
  inside(AT.plots[0] - 8, AT.plots[1] + 8, -326, 326, 8, 0.36, (x, y, z, s) => tree(one, R() < 0.6 ? 'olive' : 'neem', x, y, z, 4.5 + R() * 4.5, s));
  R = rng(2078293396);
  const median = [];
  for (let s = S0 + 10; s < S1 - 10; s += 1.7) {
    if ((s > AT.valley[0] - 70 && s < AT.valley[1] + 40) || (s > AT.abut[0] - 10 && s < AT.abut[1] + 10) || Math.floor(s / 90) % 7 === 3 && s % 90 < 14) continue;
    const f = path.at(s, (R() - 0.5) * 1.6);
    tree(median, R() < 0.5 ? 'bush' : 'bush2', f.x, f.y - 0.2, f.z, 1.25 + R() * 0.7, s, [Math.floor(s / 260) % 3 === 1 ? 196 : 124, 120 + R() * 30]);
  }

  /* packed by stretch of road, so only what is near is drawn */
  const pack = (list, key, bin) => {
    const bins = new Map();
    for (const p of list) { if (cleared(p.v[0], p.v[2])) continue; if (key === 's' && Math.abs(p.s - AT.cross) < 420) { const { s, t } = path.find(p.v[0], p.v[2]), d = dug(s, t, p.v[0], p.v[2]) - height(s, t, p.v[0], p.v[2]); if (d < -2) continue; p.v[1] += d; } const b = Math.floor(p[key] / bin); if (!bins.has(b)) bins.set(b, []); bins.get(b).push(p); }
    return [...bins].map(([b, l]) => {
      const buf = new ArrayBuffer(l.length * 24), F = new Float32Array(buf), U = new Uint8Array(buf);
      l.forEach((p, i) => { F.set(p.v, i * 6); U.set(p.b.map((q) => clamp(Math.round(q), 0, 255)), i * 24 + 20); });
      return { a: b * bin, b: (b + 1) * bin, data: buf, count: l.length };
    });
  };
  return { trees: pack(one, 's', BIN), shrubs: pack(shrubs, 's', BIN), median: pack(median, 's', BIN), groves: pack(groves, 'z', 900), counts: [one.length, shrubs.length, median.length, groves.length] };
}
