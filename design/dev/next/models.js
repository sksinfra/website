/* The five projects as architect's models. They are illustrations of the kind of work, not surveys of the places. */
import { Kit, M, R, TAU, clamp, lerp, line, mod, noise, qMul, qYaw, smooth } from './maquette.js';

const plinth = (k) => { const w = 2 * k.r; const b = k.base ?? -1.3; k.put('disc', [0, b - 1.75, 0], [w + 3.0, 3.3, w + 3.0], null, '#1b4047', M.plaster, 0, 0.6, 0, b - 3.4); k.put('disc', [0, b - 0.04, 0], [w + 1.5, 0.30, w + 1.5], null, '#dd8420', M.metal, 0.15, 0.5, 0, b - 3.4); k.floor = b - 3.4; };
const clearOf = (lines, x, z, m) => lines.every(([ln, w]) => ln.near(x, z).d > w + m);
/** Fields: furrowed sheets laid in a turned grid wherever nothing else stands. */
function fields(k, { turn = 0.3, w = 7.4, d = 5.0, gap = 0.5, keep, at = 1.0, tones = ['#cda877', '#b7a27a', '#d9bf95', '#a49c80', '#d2ad80', '#c08a50', '#9ba08a', '#ddc7a3'] }) {
  const c = Math.cos(turn), s = Math.sin(turn), n = Math.ceil(k.r / d) + 1; k.beds = [];
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const row = Math.floor(noise(j * 0.9 + 5, 3) * 3) * 1.7, u = i * (w + gap) + row, v = j * (d + gap), x = u * c + v * s, z = -u * s + v * c; if (Math.hypot(x, z) > k.r - 4.5) continue;
    let y = null, ok = true; for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1], [0, -1], [1, 0], [-1, 0]]) { const px = x + (a * w * c + b * d * s) / 2, pz = z + (-a * w * s + b * d * c) / 2, t = k.top(px, pz); if (y === null) y = t; if (Math.abs(t - y) > 0.01 || Math.hypot(px, pz) > k.r - 0.8 || !keep(px, pz)) { ok = false; break; } }
    if (!ok) continue; const half = k.R() < 0.35, q = k.R; for (const e of half ? [-1, 1] : [0]) k.box(x + e * w * c / 4, y, z - e * w * s / 4, half ? w / 2 - 0.2 : w, 0.16, d, turn + (q() < 0.4 ? Math.PI / 2 : 0) * 0, tones[Math.floor(q() * tones.length)], M.field, at + (Math.hypot(x, z) / k.r) * 0.9, 0.45, 3); k.beds.push([x, y, z]);
  }
}
/** A town: houses on a loose grid, closer and taller in the middle. */
function town(k, { x: cx, z: cz, r, turn = 0.2, pitch = 3.1, keep, tall = 1, at = 1.5, fill = 0.92 }) {
  const c = Math.cos(turn), s = Math.sin(turn), n = Math.ceil(r / pitch), q = k.R;
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const lane = (i % 4 === 0 ? 0.5 : 0) + (j % 5 === 0 ? 0.4 : 0), u = i * pitch + (q() - 0.5) * 0.7 + lane, v = j * pitch + (q() - 0.5) * 0.7, x = cx + u * c + v * s, z = cz - u * s + v * c, d = Math.hypot(x - cx, z - cz) / r; if (d > 1 || q() > fill * (1.12 - d * 0.62) || !keep(x, z)) continue;
    const y = k.top(x, z), near = 1 - d, w = lerp(1.7, 2.6, q()), l = lerp(1.7, 2.8, q()), h = (1.2 + q() * 1.5 + near * near * 4.4 * q() * tall) * 1.0; if (Math.hypot(x, z) > k.r - 3) continue;
    if (q() < 0.10) k.tree(x, y, z, lerp(1.5, 2.3, q()), at + d * 0.8 + 0.4); else k.house(x, y, z, w, l, h, turn + (q() < 0.12 ? 0.3 : 0), at + d * 0.9 + q() * 0.25);
  }
}
function avenue(k, ln, off, { every = 5, from = 0.02, to = 0.98, s = 1.7, at = 2.0, keep = () => true } = {}) { for (let d = ln.L * from; d < ln.L * to; d += every) for (const t of [-off, off]) { const c = ln.at(d + k.R() * 1.2, t), y = k.top(c.x, c.z); if (Math.hypot(c.x, c.z) < k.r - 1.5 && keep(c.x, c.z) && c.y - y < 1.4) k.tree(c.x, y, c.z, s * lerp(0.8, 1.15, k.R()), at + d / ln.L * 0.9); } }
function lamps(k, ln, off, { every = 7, from = 0, to = 1, at = 2.4 } = {}) { for (let d = ln.L * from + 2; d < ln.L * to - 1; d += every) { const c = ln.at(d), t = at + d / ln.L * 0.6; if (Math.hypot(c.x, c.z) > k.r - 1) continue; k.put('rod', [c.x, c.y + 1.6, c.z], [0.13, 3.0, 0.13], null, '#28464c', M.metal, t, 0.4, 0, c.y); k.put('box', [c.x, c.y + 3.05, c.z], [2.3, 0.10, 0.14], qYaw(c.yaw), '#28464c', M.metal, t + 0.1, 0.4, 2); for (const e of [-1, 1]) k.put('box', [c.x + c.rx * e * 1.1, c.y + 2.98, c.z + c.rz * e * 1.1], [0.42, 0.10, 0.22], qYaw(c.yaw), '#ffd58c', M.lamp, t + 0.15, 0.4, 2); } }
const arc = (x, z, r, a0, a1, y0, y1, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [x + Math.cos(a) * r, z + Math.sin(a) * r, lerp(y0, y1, smooth(0, 1, i / n))]; });

/* ---- 1. a bypass round a city: the through traffic leaves the old road, crosses the railway and the radial road ---- */
export function amritsar() {
  const k = new Kit({ r: 60, seed: 11, step: 0.95 }), g0 = (x, z) => 2.0 + 3.4 * smooth(0.40, 0.72, noise(x / 52 + 3, z / 52 + 9)) + 1.1 * noise(x / 21 + 1, z / 21);
  k.ground = { h: g0 }; k.clock = 4.6; k.stack = 0.12;
  const canal = line([[68, 10], [53, 25], [38, 37], [20, 46], [2, 51], [-16, 54], [-34, 62]]).drape(g0, 24, 0); channel(k, canal, g0, { level: 1.15, bank: 2.0, w: 2.5 }); const g = (x, z) => Math.max(k.ground.h(x, z), 2.0);
  const by = line([[-66, -16], [-46, 2], [-26, 17], [0, 27], [25, 25], [43, 8], [52, -16], [60, -40]]).drape(g, 16, 0.6), old = line([[-66, -20], [-38, -20], [-10, -17], [16, -15], [38, -20], [64, -30]]).drape(g, 10, 0.25), radial = line([[13, -14], [9, 2], [4, 26], [-2, 44], [-4, 64]]).drape(g, 8, 0.25), rail = line([[-54, 40], [-36, 24], [-22, 6], [-17, -20], [-20, -64]]).drape(g, 14, 0.3);
  // the bypass climbs over the railway and over the radial road
  const cross = [by.near(...near(by, rail)), by.near(...near(by, radial))]; by.each((i, s) => { for (const [c, up, w] of [[cross[0], 2.5, 15], [cross[1], 2.7, 17]]) by.y[i] += up * (1 - smooth(w * 0.32, w, Math.abs(s - c.s))); });
  k.cuts.push({ ln: rail, w: 3.0, deep: 0.3, from: 0, to: 1 });
  k.span = 2.0; k.road(by, { w: 5.2, t0: 1.0, t1: 2.8 }); k.road(old, { w: 3.0, old: true, t0: 0.7, t1: 1.7 }); k.road(radial, { w: 3.4, t0: 0.9, t1: 2.2, median: false });
  k.strip(rail, 2.6, R.rail, { t0: 0.8, t1: 1.8, thick: 0.4 });
  const X = cross[1], c = by.at(X.s), yl = radial.near(c.x, c.z).y, dir = by.at(X.s);
  const ramps = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => { const P = (u, v, y) => [c.x + dir.tx * u + dir.rx * v, c.z + dir.tz * u + dir.rz * v, y]; const e = by.at(X.s + a * 19, b * 3.6), rn = radial.near(c.x + dir.rx * b * 13, c.z + dir.rz * b * 13), q = radial.at(rn.s); return line([[e.x, e.z, e.y - 0.02], [...P(a * 11, b * 5.4, 0).slice(0, 2), lerp(e.y, yl, 0.45)], [...P(a * 4.6, b * 9.2, 0).slice(0, 2), yl + 0.25], [q.x, q.z, q.y + 0.04]]); });
  ramps.forEach((r, i) => k.road(r, { w: 1.9, median: false, t0: 1.9 + i * 0.08, t1: 2.5 + i * 0.08 }));
  const roads = [[by, 3.2], [old, 2.0], [radial, 2.0], [rail, 1.8], [canal, 3.6], ...ramps.map((r) => [r, 1.6])], T = [17, -17];
  k.after = () => {
    plinth(k);
    town(k, { x: T[0], z: T[1], r: 25, turn: 0.22, keep: (x, z) => clearOf(roads, x, z, 0.9), tall: 1.1 });
    town(k, { x: -40, z: -34, r: 10, turn: -0.2, keep: (x, z) => clearOf(roads, x, z, 0.9), tall: 0.2, at: 1.9 });
    fields(k, { turn: -0.38, keep: (x, z) => clearOf(roads, x, z, 1.4) && Math.hypot(x - T[0], z - T[1]) > 25 && Math.hypot(x + 40, z + 34) > 10 });
    avenue(k, by, 4.6, { every: 3.7, keep: (x, z) => clearOf(roads.slice(1), x, z, 0.8) }); lamps(k, by, 0, { every: 6.5, from: 0.1, to: 0.9 });
    for (const [x, y, z] of k.beds) if (k.R() < 0.30) { const a = k.R() * TAU; k.tree(x + Math.cos(a) * 3.9, k.top(x + Math.cos(a) * 3.9, z + Math.sin(a) * 2.9), z + Math.sin(a) * 2.9, lerp(1.4, 2.4, k.R()), 2.2 + k.R() * 0.6); }
    for (let i = 0; i < 3; i++) { const x = T[0] + (k.R() - 0.5) * 34, z = T[1] + (k.R() - 0.5) * 34; if (clearOf(roads, x, z, 2)) tank(k, x, z, 3.2); }
    k.traffic(by, { n: 15, w: 5.2, speed: 6.4, after: 3.0 }); k.traffic(old, { n: 5, w: 3, lanes: 1, speed: 2.6, after: 2.6, big: 0.2 }); k.traffic(radial, { n: 3, w: 3, lanes: 1, speed: 2.8, after: 2.6, big: 0.2 });
    k.movers.push({ ln: rail, d: 40, off: -0.65, v: 7, kind: 'train', cars: 7, after: 2.8, from: 0, to: 1 });
  };
  k.view = { yaw: 0.36, pitch: 0.56, dist: 268, at: [0, -1, 1], fov: 0.42 };
  k.notes = [['Four-lane bypass', () => { const c = by.at(by.L * 0.635); return [c.x, c.y + 0.4, c.z]; }], ['Amritsar–Khemkaran road, NH-354', () => { const c = radial.at(radial.L * 0.80); return [c.x, c.y + 0.4, c.z]; }, 1], ['Amritsar', () => [T[0] - 2, k.top(T[0], T[1]) + 7, T[1] - 4]]];
  return k;
}
const near = (a, b) => { let m = 1e9, p = [0, 0]; for (let i = 0; i <= a.m; i++) { const q = b.near(a.x[i], a.z[i]); if (q.d < m) { m = q.d; p = [a.x[i], a.z[i]]; } } return p; };
function tank(k, x, z, h = 4, at = 2.2) { const y = k.top(x, z); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.bar([x + Math.cos(a) * 0.9, y, z + Math.sin(a) * 0.9], [x + Math.cos(a) * 0.62, y + h, z + Math.sin(a) * 0.62], 0.16, '#f4ead6', 0, at, 0.4); } k.put('cup', [x, y + h + 0.05, z], [3.0, 0.5, 3.0], [1, 0, 0, 0], '#f4ead6', 0, at + 0.2, 0.4, 3); k.put('cyl', [x, y + h + 1.15, z], [3.0, 1.8, 3.0], null, '#f7eedd', 0, at + 0.25, 0.4, 3); k.put('cone', [x, y + h + 2.4, z], [3.2, 0.8, 3.2], null, '#24505a', 0, at + 0.3, 0.4, 3); }

/** A canal: a channel cut through the ground from rim to rim and filled to one level, with an even bank on both sides. */
function channel(k, ln, g, { level, bank, w, a = 6, b = 17 }) { k.water = level; k.ground.h = (x, z) => { const d = ln.near(x, z).d; return lerp(lerp(level - 1.6, bank + 0.42, Math.min(1, Math.max(0, (d - w + 1.0) / 2.8))), g(x, z), smooth(a, b, d)); }; }

/* ---- 2. a ring road: the second half closes the circle ---- */
export function raebareli() {
  const k = new Kit({ r: 60, seed: 23, step: 0.95 }), stream = line([[-66, 26], [-42, 34], [-20, 27], [-6, 33], [10, 45], [30, 42], [46, 28], [66, 30]]);
  const g = (x, z) => { const q = stream.near(x, z).d; return 1.2 + 3.6 * noise(x / 50 + 13, z / 50 + 2) + 0.9 * noise(x / 19, z / 19 + 4) - 0.2 - 4.6 * (1 - smooth(3.0, 10.5, q)); };
  k.ground = { h: g }; k.water = -0.9; k.clock = 4.8; k.stack = 0.11; k.span = 1.7;
  const ring = line(Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU, r = 39.5 + 2.6 * Math.sin(a * 2 + 0.7) + 1.4 * Math.sin(a * 3); return [Math.cos(a) * r, Math.sin(a) * r]; }), { closed: true }).drape((x, z) => Math.max(g(x, z), 1.9), 13, 0.7);
  const spokes = [0.25, 1.28, 2.34, 3.40, 4.36, 5.35].map((a, i) => line([[Math.cos(a) * 4, Math.sin(a) * 4], [Math.cos(a + 0.08) * 20, Math.sin(a + 0.08) * 20], [Math.cos(a) * 40, Math.sin(a) * 40], [Math.cos(a - 0.10) * 66, Math.sin(a - 0.10) * 66]]).drape((x, z) => Math.max(g(x, z), 0.8), 8, 0.25));
  const over = spokes.map((s) => ring.near(...near(ring, s))); ring.each((i, s) => { over.forEach((o, n) => { if (n % 2) return; const d = Math.abs(mod(s - o.s + ring.L / 2, ring.L) - ring.L / 2); ring.y[i] += 2.5 * (1 - smooth(4.6, 14, d)); }); });
  const A = 0.40;
  k.road(ring, { w: 5.0, t0: 1.0, t1: 3.0, from: 0, to: 1 - A }); k.road(ring, { w: 5.0, old: true, t0: 0.6, t1: 1.6, from: 1 - A, to: 1 }); k.strip(ring, 0.42, R.edge, { up: 0.20, thick: 0.3, t0: 0.8, t1: 1.7, from: 1 - A, to: 1 });
  spokes.forEach((s, i) => k.road(s, { w: 2.8, old: true, t0: 0.6 + i * 0.05, t1: 1.6 + i * 0.05 }));
  const ramps = []; over.forEach((o, n) => { const c = ring.at(o.s), s = spokes[n]; if (n % 2) return; for (const a of [-1, 1]) for (const b of [-1, 1]) { const e = ring.at(o.s + a * 14.5, b * 3.3), q = s.at(s.near(c.x + c.rx * b * 10, c.z + c.rz * b * 10).s); ramps.push(line([[e.x, e.z, e.y], [lerp(e.x, q.x, 0.55) + c.rx * b * -1.8, lerp(e.z, q.z, 0.55) + c.rz * b * -1.8, lerp(e.y, q.y, 0.7)], [q.x, q.z, q.y + 0.04]])); } });
  ramps.forEach((r) => k.road(r, { w: 1.7, median: false, t0: 2.0, t1: 2.6 }));
  const roads = [[ring, 3.1], ...spokes.map((s) => [s, 1.9]), [stream, 6], ...ramps.map((r) => [r, 1.4])];
  k.after = () => {
    plinth(k);
    town(k, { x: 0, z: -2, r: 27, turn: 0.42, keep: (x, z) => clearOf(roads, x, z, 0.8), tall: 1.7, fill: 0.98 });
    fields(k, { turn: 0.5, w: 7, keep: (x, z) => clearOf(roads, x, z, 1.4) && Math.hypot(x, z + 2) > 27.5 });
    avenue(k, ring, 4.5, { every: 3.9, keep: (x, z) => clearOf(roads.slice(1), x, z, 0.8) }); lamps(k, ring, 0, { every: 6.6, from: 0, to: 1 - A });
    over.forEach((o, n) => { if (n % 2 === 0) return; const c = ring.at(o.s); k.put('cyl', [c.x, c.y + 0.14, c.z], [6.4, 0.34, 6.4], null, '#f4ead6', 0, 2.5, 0.4, 4); k.put('cyl', [c.x, c.y + 0.36, c.z], [5.2, 0.2, 5.2], null, '#c9b27a', M.field, 2.6, 0.4, 4); k.tree(c.x, c.y + 0.4, c.z, 2.6, 2.8); });
    for (const [x, y, z] of k.beds) if (k.R() < 0.34) { const a = k.R() * TAU, X = x + Math.cos(a) * 3.6, Z = z + Math.sin(a) * 2.9; k.tree(X, k.top(X, Z), Z, lerp(1.4, 2.5, k.R()), 2.2 + k.R() * 0.6); }
    tank(k, -9, 14, 4.4); tank(k, 13, -20, 4);
    k.traffic(ring, { n: 22, w: 5.0, speed: 6.6, after: 3.2 }); spokes.forEach((s) => k.traffic(s, { n: 3, w: 2.8, lanes: 1, speed: 2.8, after: 2.6, big: 0.25 }));
  };
  k.view = { yaw: -0.25, pitch: 0.66, dist: 268, at: [0, -1, 2], fov: 0.42 };
  k.notes = [['Four-lane ring road', () => { const c = ring.at(ring.L * 0.155); return [c.x, c.y + 0.4, c.z]; }], ['Raebareli', () => [-1, k.top(0, -2) + 10, -6]]];
  return k;
}

/* ---- 3. an industrial estate: its roads and its drains, before and between the works ---- */
export function jhansi() {
  const k = new Kit({ r: 60, seed: 37, step: 0.95 }), tl = 0.30, c = Math.cos(tl), s = Math.sin(tl), to = (u, v) => [u * c + v * s, -u * s + v * c], uv = (x, z) => [x * c - z * s, x * s + z * c];
  const g = (x, z) => { const [u, v] = uv(x, z), far = smooth(-17, -44, v) + smooth(40, 60, -u) * 0.7; return 2.0 + 0.9 * noise(x / 40, z / 40) * smooth(0, 1, far) + far * (3 + 9.5 * smooth(0.40, 0.66, noise(x / 24 + 4, z / 24 + 7))); };
  k.ground = { h: g }; k.clock = 4.6; k.stack = 0.09;
  const L = (pts) => line(pts.map(([u, v]) => to(u, v))).drape(g, 10, 0.55), spine = L([[-68, 14], [-30, 14], [0, 14], [30, 14], [68, 14]]), rows = [[-36], [-9], [18], [45]].map(([u]) => L([[u, -20], [u, 0], [u, 14], [u, 34], [u, 52]])), back = L([[-52, -20], [-20, -20], [10, -20], [36, -20], [58, -20]]), front = L([[-42, 38], [-14, 38], [14, 38], [44, 38]]);
  const roads = [spine, ...rows, back, front]; k.road(spine, { w: 5.0, t0: 0.9, t1: 2.2 }); rows.forEach((r, i) => k.road(r, { w: 3.0, median: false, t0: 1.2 + i * 0.15, t1: 2.0 + i * 0.15 })); for (const r of [back, front]) k.road(r, { w: 3.0, median: false, t0: 1.6, t1: 2.5 });
  const all = [[spine, 3.0], ...[...rows, back, front].map((r) => [r, 2.0])];
  // open drains on both sides of every road, falling to a pond
  const drains = []; for (const [a, b, v] of [[-34, -11, 0], [-7, 16, 0], [20, 43, 0]]) for (const V of [-17.6, 10.6, 17.4, 35.6]) drains.push(L([[a, V], [(a + b) / 2, V], [b, V]])); for (const u of [-33.6, -11.4, -6.6, 15.6, 20.4, 42.6]) for (const [p, q] of [[-17.6, 10.6], [17.4, 35.6]]) drains.push(L([[u, p], [u, (p + q) / 2], [u, q]]));
  drains.forEach((d) => { d.each((i) => { d.y[i] -= 0.32; }); k.strip(d, 0.95, R.drain, { t0: 2.0, t1: 2.9, thick: 0.3 }); });
  k.after = () => {
    plinth(k); const q = k.R, col = () => ['#f7eedd', '#efe2ca', '#fbf5e8', '#e3d2b3'][Math.floor(q() * 4)], at = (u, v) => { const [x, z] = to(u, v); return [x, k.top(x, z), z]; };
    const hall = (u, v, w, d, h, kind, t) => { const [x, y, z] = at(u, v), a = col(); k.box(x, y, z, w, h, d, tl, a, 0, t, 0.5); k.box(x, y, z, w + 0.7, 0.18, d + 0.7, tl, '#dccaa5', 0, t - 0.2, 0.3);
      if (kind === 'saw') { const n = Math.round(w / 2.7); for (let i = 0; i < n; i++) { const [X, , Z] = at(u - w / 2 + (i + 0.5) * w / n, v); k.put('saw', [X, y + h + 0.62, Z], [w / n, 1.24, d], qYaw(tl), '#e9dcc2', M.sheet, t + 0.25 + i * 0.04, 0.4, 4); k.put('box', [X - Math.cos(tl) * (w / n / 2 - 0.05), y + h + 0.62, Z + Math.sin(tl) * (w / n / 2 - 0.05)], [0.05, 0.8, d * 0.94], qYaw(tl), '#1e4850', M.glass, t + 0.3 + i * 0.04, 0.4, 4); } }
      else if (kind === 'gable') k.put('gable', [x, y + h + 0.8, z], [w + 0.4, 1.6, d + 0.3], qYaw(tl), '#5f8488', M.sheet, t + 0.25, 0.4, 4);
      else if (kind === 'solar') { k.box(x, y + h, z, w + 0.1, 0.16, d + 0.1, tl, '#fffaf0', 0, t + 0.2, 0.4); const nx = Math.floor(w / 2.2), nz = Math.floor(d / 1.7); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const [X, , Z] = at(u - w / 2 + (i + 0.5) * w / nx, v - d / 2 + (j + 0.5) * d / nz); k.put('box', [X, y + h + 0.42, Z], [w / nx - 0.35, 0.07, d / nz - 0.5], qMul(qYaw(tl), [Math.sin(0.16), 0, 0, Math.cos(0.16)]), '#173b46', M.solar, t + 0.35 + (i + j) * 0.03, 0.35, 3); } }
      else { k.box(x, y + h, z, w + 0.1, 0.16, d + 0.1, tl, '#fffaf0', 0, t + 0.2, 0.4); for (let i = 0; i < 3; i++) { const [X, , Z] = at(u + (i - 1) * w * 0.28, v + (q() - 0.5) * d * 0.4); k.box(X, y + h + 0.16, Z, 0.9, 0.6, 0.7, tl, '#c7d0cc', M.metal, t + 0.35, 0.3); } }
      const [dx, , dz] = at(u, v + d / 2 + 0.02); k.box(dx, y, dz, w * 0.22, h * 0.62, 0.08, tl, '#24505a', M.sheet, t + 0.3, 0.3); };
    hall(-22.5, -4, 18, 13, 4.0, 'saw', 1.7); hall(4.5, -9, 17, 9, 3.6, 'gable', 1.85); hall(4.5, 3.4, 17, 7, 3.0, 'solar', 1.95); hall(26.4, -8, 9, 12, 4.4, 'solar', 2.0); hall(37.2, -8, 8, 12, 3.4, 'gable', 2.05); hall(31.4, 4.4, 18, 5.6, 2.8, 'flat', 2.1); hall(-27.6, 26.5, 8, 11, 3.2, 'gable', 2.05); hall(-17, 26.5, 8, 11, 5.4, 'flat', 2.1); hall(4.4, 26.4, 17.4, 12, 3.8, 'saw', 2.2);
    // the plots that are still free: pegged out
    for (const [u0, u1, v0, v1] of [[21.6, 41.4, 18.8, 34.2]]) for (let i = 0; i <= 3; i++) for (let j = 0; j <= 2; j++) { const [x, y, z] = at(lerp(u0, u1, i / 3), lerp(v0, v1, j / 2)); k.put('cyl', [x, y + 0.45, z], [0.34, 0.9, 0.34], null, '#e8a13a', 0, 2.5 + i * 0.08, 0.3); if (i < 3) { const [X, Y, Z] = at(lerp(u0, u1, (i + 1) / 3), lerp(v0, v1, j / 2)); k.bar([x, y + 0.7, z], [X, Y + 0.7, Z], 0.05, '#f4ead6', 0, 2.8, 0.3); } if (j < 2) { const [X, Y, Z] = at(lerp(u0, u1, i / 3), lerp(v0, v1, (j + 1) / 2)); k.bar([x, y + 0.7, z], [X, Y + 0.7, Z], 0.05, '#f4ead6', 0, 2.8, 0.3); } }
    { const [x, y, z] = at(27, 25), ex = to(1, 0); k.box(x, y, z, 5.2, 0.14, 6, tl, '#c49e68', 0, 2.6, 0.3); digger(k, x + 0.4, y + 0.14, z, tl + 0.9, 2.9); }
    { const [x, , z] = at(-47, 24); tank(k, x, z, 5.4, 2.4); } { const [x, , z] = at(-46, 2); tank(k, x, z, 4.2, 2.4); }
    // the gate across the spine
    for (const e of [-1, 1]) { const [x, y, z] = at(-47, 14 + e * 4.1); k.box(x, y, z, 1.2, 5.0, 1.2, tl, '#f7eedd', 0, 2.2, 0.4); } { const [x, y, z] = at(-47, 14); k.box(x, y + 5, z, 1.4, 0.8, 10.4, tl, '#24505a', 0, 2.5, 0.4, 4); k.box(x, y + 5.8, z, 0.8, 0.26, 10.8, tl, '#e8a13a', 0, 2.6, 0.4, 4); }
    for (const [ln] of all) avenue(k, ln, ln === spine ? 4.6 : 3.3, { every: 4.2, s: 1.6, at: 2.4, keep: (x, z) => { const [u, v] = uv(x, z); return clearOf(all, x, z, 0.5) && drains.every((d) => d.near(x, z).d > 0.95) && v > -24 && v < 44; } });
    for (let i = 0; i < 150; i++) { const a = q() * TAU, r = Math.sqrt(q()) * 57, x = Math.cos(a) * r, z = Math.sin(a) * r, [u, v] = uv(x, z); if (v > -25 && v < 44 && u > -50) continue; if (noise(x / 13, z / 13) < 0.5) continue; k.tree(x, k.top(x, z), z, lerp(1.2, 2.4, q()), 2.0 + q() * 0.9); }
    lamps(k, spine, 0, { every: 6.8 }); k.traffic(spine, { n: 9, w: 5, speed: 5.6, after: 3.0, big: 0.75 }); rows.forEach((r) => k.traffic(r, { n: 3, w: 3, lanes: 1, speed: 3.2, after: 3.0, big: 0.7 })); for (const r of [back, front]) k.traffic(r, { n: 3, w: 3, lanes: 1, speed: 3.0, after: 3.1, big: 0.7 });
  };
  k.view = { yaw: 0.10, pitch: 0.62, dist: 268, at: [0, -1, 2], fov: 0.42 };
  k.notes = [['Internal road network', () => { const c = spine.at(spine.L * 0.36); return [c.x, c.y + 0.4, c.z]; }], ['Drainage beside every road', () => { const [x, z] = to(20.4, 26); return [x, k.top(x, z) + 0.6, z]; }]];
  return k;
}
/** An excavator, in a few solids. */
function digger(k, x, y, z, yaw, at) { const c = Math.cos(yaw), s = Math.sin(yaw), P = (a, h, b) => [x + a * c + b * s, y + h, z - a * s + b * c], Q = qYaw(yaw); for (const e of [-0.62, 0.62]) k.put('box', P(e, 0.26, 0), [0.40, 0.5, 2.2], Q, '#24363b', 0, at, 0.4, 4); k.put('box', P(0, 0.92, -0.25), [1.45, 0.75, 1.7], Q, '#e8a13a', M.metal, at + 0.05, 0.4, 4); k.put('box', P(-0.4, 1.55, 0.3), [0.6, 0.8, 0.8], Q, '#22363b', M.glass, at + 0.1, 0.4, 4); k.bar(P(0.3, 1.1, 0.5), P(0.3, 3.0, 2.0), 0.26, '#e8a13a', M.metal, at + 0.12, 0.4, 4, 'box'); k.bar(P(0.3, 3.0, 2.0), P(0.3, 1.3, 3.1), 0.22, '#e8a13a', M.metal, at + 0.14, 0.4, 4, 'box'); k.put('box', P(0.3, 0.95, 3.0), [0.7, 0.6, 0.55], Q, '#24363b', M.metal, at + 0.16, 0.4, 4); }

/* ---- 4. a stronger network: a substation, the high line, and the poles into the villages ---- */
export function rdss() {
  const k = new Kit({ r: 60, seed: 53, step: 0.95 }), g = (x, z) => 1.6 + 3.0 * smooth(0.42, 0.74, noise(x / 48 + 8, z / 48 + 1)) + 0.9 * noise(x / 20 + 6, z / 20);
  k.ground = { h: g }; k.clock = 4.8; k.stack = 0.12; k.night = 0.45;
  const road = line([[-66, 30], [-36, 27], [-8, 30], [16, 22], [40, 26], [66, 20]]).drape(g, 10, 0.25), lane = line([[16, 22], [22, 4], [18, -16], [26, -40], [24, -66]]).drape(g, 8, 0.25), canal = line([[-66, -8], [-44, -14], [-24, -34], [-14, -66]]).drape(g, 18, 0);
  channel(k, canal, g, { level: 0.42, bank: 1.3, w: 2.0, a: 5, b: 14 }); k.cuts.push({ ln: line([[-34, 8], [-14, 8]]).drape(() => g(-24, 8), 4, 0), w: 25, deep: 0, from: 0, to: 1, bank: 3 });
  k.road(road, { w: 3.0, old: true, t0: 0.6, t1: 1.6 }); k.road(lane, { w: 2.4, old: true, t0: 0.8, t1: 1.7 });
  const roads = [[road, 2.0], [lane, 1.7], [canal, 3]], V = [[34, -8, 11], [6, -34, 10], [-6, 46, 9], [40, 42, 8]];
  k.after = () => {
    plinth(k); const q = k.R, y0 = k.top(-24, 8), S = [-24, 8];
    // the yard
    k.box(S[0], y0, S[1], 24, 0.22, 20, 0, '#d9cdb6', 0, 1.0, 0.4); for (let i = 0; i <= 12; i++) for (const e of [-1, 1]) k.put('box', [S[0] - 12 + i * 2, y0 + 0.85, S[1] + e * 10], [0.12, 1.3, 0.12], null, '#f4ead6', 0, 1.3 + i * 0.02, 0.3); for (let i = 0; i <= 10; i++) for (const e of [-1, 1]) k.put('box', [S[0] + e * 12, y0 + 0.85, S[1] - 10 + i * 2], [0.12, 1.3, 0.12], null, '#f4ead6', 0, 1.3 + i * 0.02, 0.3);
    for (const e of [-1, 1]) for (const h of [0.6, 1.2]) { k.box(S[0], y0 + h, S[1] + e * 10, 24, 0.07, 0.07, 0, '#f4ead6', 0, 1.6, 0.3); k.box(S[0] + e * 12, y0 + h, S[1], 0.07, 0.07, 20, 0, '#f4ead6', 0, 1.6, 0.3); }
    const gantry = (x, h, t) => { for (const z of [-7, 0, 7]) for (const [a, b] of [[-0.45, -0.45], [0.45, -0.45], [0.45, 0.45], [-0.45, 0.45]]) k.bar([x + a, y0 + 0.2, S[1] + z + b], [x + a * 0.5, y0 + h, S[1] + z + b * 0.5], 0.13, '#4a6a70', M.metal, t, 0.4); for (const u of [-0.25, 0.25]) k.box(x + u, y0 + h - 0.3, S[1], 0.13, 0.13, 14.6, 0, '#4a6a70', M.metal, t + 0.2, 0.3, 3); k.box(x, y0 + h - 0.05, S[1], 0.7, 0.14, 14.6, 0, '#4a6a70', M.metal, t + 0.2, 0.3, 3); };
    gantry(-33, 6.6, 1.4); gantry(-22, 6.0, 1.55); gantry(-15.4, 4.6, 1.7);
    for (const z of [-5.4, -3.5, -1.6, 1.6, 3.5, 5.4]) { k.wire([-33, y0 + 6.0, S[1] + z], [-22, y0 + 5.4, S[1] + z], 0.5, { t0: 2.0, t1: 2.3, phase: z * 5 }); k.put('cyl', [-28, y0 + 1.6, S[1] + z], [0.34, 2.4, 0.34], null, '#a4563a', 0, 1.8, 0.3); k.put('cyl', [-28, y0 + 2.9, S[1] + z], [0.5, 0.3, 0.5], null, '#24505a', M.metal, 1.9, 0.3); k.put('box', [-28, y0 + 0.4, S[1] + z], [0.6, 0.7, 0.6], null, '#efe2ca', 0, 1.7, 0.3); }
    for (const z of [-4.2, 4.2]) { const X = -18.8, Z = S[1] + z; k.box(X, y0 + 0.2, Z, 3.6, 0.4, 5.0, 0, '#bfb097', 0, 1.6, 0.3); k.box(X, y0 + 0.6, Z, 2.5, 2.7, 3.7, 0, '#e8a13a', M.metal, 1.9, 0.5); for (const e of [-1, 1]) for (let i = 0; i < 7; i++) k.box(X + e * 1.62, y0 + 0.8, Z - 1.5 + i * 0.5, 0.6, 2.2, 0.16, 0, '#c98a2e', M.metal, 2.0 + i * 0.03, 0.3); k.put('cyl', [X + 0.2, y0 + 4.0, Z], [0.9, 3.2, 0.9], [Math.sin(Math.PI / 4), 0, 0, Math.cos(Math.PI / 4)], '#e8a13a', M.metal, 2.1, 0.4); for (const e of [-1, 0, 1]) { k.put('cone', [X - 0.6, y0 + 4.0, Z + e * 1.1], [0.5, 1.6, 0.5], null, '#a4563a', 0, 2.2, 0.3); k.wire([X - 0.6, y0 + 4.8, Z + e * 1.1], [-22, y0 + 5.4, Z + e * 1.4], 0.2, { t0: 2.4, t1: 2.5, w: 0.08, phase: e * 7 }); k.wire([X + 0.8, y0 + 3.5, Z + e * 1.1], [-15.4, y0 + 4.3, Z + e * 1.3], 0.2, { t0: 2.4, t1: 2.5, w: 0.08, phase: e * 7 }); } }
    k.house(-31.5, y0 + 0.2, 1.2, 4.6, 3.4, 2.0, 0, 1.9, '#fbf5e8');
    // the high line: lattice towers from the edge into the yard, and out again
    const tower = (x, z, yaw, h, t) => { const y = k.top(x, z), c = Math.cos(yaw), s = Math.sin(yaw), P = (a, b, u) => [x + a * c + b * s, y + u, z - a * s + b * c], w = (u) => lerp(1.7, 0.32, Math.pow(u / h, 0.8)), arms = [0.66, 0.79, 0.92]; k.put('box', [x, y + 0.12, z], [4.0, 0.24, 4.0], qYaw(yaw), '#efe2ca', 0, t - 0.2, 0.3);
      const lv = [0, 0.2, 0.38, 0.54, 0.68, 0.82, 0.94, 1].map((v) => v * h); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (let i = 0; i < 7; i++) { const u = lv[i], v = lv[i + 1]; k.bar(P(a * w(u), b * w(u), u), P(a * w(v), b * w(v), v), 0.20, '#35565d', M.metal, t + i * 0.05, 0.25); const [a2, b2] = [-b, a]; k.bar(P(a * w(u), b * w(u), u), P(a2 * w(v), b2 * w(v), v), 0.11, '#4f7077', M.metal, t + i * 0.05 + 0.05, 0.25); }
      const tips = []; for (const [i, f] of arms.entries()) { const u = f * h, l = [3.6, 3.1, 2.6][i]; for (const e of [-1, 1]) { for (const b of [-1, 1]) k.bar(P(e * w(u), b * w(u), u), P(e * l, 0, u + 0.15), 0.13, '#35565d', M.metal, t + 0.4, 0.3); k.bar(P(e * w(u + 1.2), 0, u + 1.2), P(e * l, 0, u + 0.15), 0.11, '#35565d', M.metal, t + 0.4, 0.3); const p = P(e * l, 0, u + 0.1); k.put('cyl', [p[0], p[1] - 0.6, p[2]], [0.26, 1.0, 0.26], null, '#a4563a', 0, t + 0.5, 0.3, 2); tips.push([p[0], p[1] - 1.15, p[2]]); } } return tips; };
    const run = (pts, h, t) => { let last = null; pts.forEach(([x, z], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], yaw = Math.atan2(b[0] - a[0], b[1] - a[1]), tips = tower(x, z, yaw, h, t + i * 0.16); if (last) tips.forEach((p, j) => k.wire(last[j], p, 1.9, { t0: t + 0.7 + i * 0.16, t1: t + 1.0 + i * 0.16, phase: i * 25 + j * 4 })); last = tips; }); return last; };
    const a = run([[-57, -10], [-49, 0]], 13, 1.4), b = run([[-4, 12], [16, 10], [37, 9], [56, 5]], 13, 1.7); a.forEach((p, j) => k.wire(p, [-33, y0 + 6.2, S[1] + [-5.4, 5.4, -3.5, 3.5, -1.6, 1.6][j]], 1.0, { t0: 2.4, t1: 2.6, phase: 50 + j * 4 }));
    { const first = []; for (let j = 0; j < 6; j++) first.push([-15.4, y0 + 4.4, S[1] + [-5.4, 5.4, -3.5, 3.5, -1.6, 1.6][j]]); const yaw = Math.atan2(20, -2), h = 13, y = k.top(-4, 12), c = Math.cos(yaw), s = Math.sin(yaw); [0.66, 0.79, 0.92].forEach((f, i) => [-1, 1].forEach((e, m) => { const l = [3.6, 3.1, 2.6][i]; k.wire(first[i * 2 + m], [-4 + e * l * c, y + f * h - 1.05, 12 - e * l * s], 0.6, { t0: 2.4, t1: 2.6, phase: i * 9 + m * 4 }); })); }
    // villages, and the low poles that reach them
    V.forEach(([x, z, r], i) => town(k, { x, z, r, turn: 0.3 * i - 0.2, keep: (a, b) => clearOf(roads, a, b, 0.8), tall: 0.35, at: 1.8, pitch: 3.9 }));
    const poles = (pts, t) => { let last = null, n = 0; const ln = line(pts), m = Math.round(ln.L / 6.4); for (let i = 0; i <= m; i++) { const c = ln.at(i / m * ln.L), y = k.top(c.x, c.z); if (Math.hypot(c.x, c.z) > k.r - 1) { last = null; continue; } k.put('rod', [c.x, y + 1.9, c.z], [0.22, 3.8, 0.22], null, '#f4ead6', 0, t + i * 0.05, 0.3); k.put('box', [c.x, y + 3.5, c.z], [1.7, 0.13, 0.13], qYaw(c.yaw), '#35565d', M.metal, t + i * 0.05 + 0.1, 0.3); const tips = [-0.75, 0, 0.75].map((e) => [c.x + c.rx * e, y + 3.72, c.z + c.rz * e]); if (last) tips.forEach((p, j) => k.wire(last[j], p, 0.35, { t0: t + 0.4 + i * 0.05, t1: t + 0.5 + i * 0.05, w: 0.075, phase: n + j * 3, n: 8 })); last = tips; n += 6.4; if (i % 4 === 2) { k.box(c.x, y + 2.0, c.z + 0.35, 0.9, 0.9, 0.7, c.yaw, '#e8a13a', M.metal, t + 0.4 + i * 0.05, 0.3, 2); } } };
    poles([[-12, 16], [-6, 24], [-8, 38], [-12, 54]], 2.0); poles([[-12, 0], [-2, -10], [2, -24], [10, -40], [8, -56]], 2.1); poles([[16, 16], [24, 6], [26, -10], [40, -20], [56, -18]], 2.2); poles([[-6, 25.6], [14, 26], [30, 32], [42, 40]], 2.2);
    fields(k, { turn: 0.1, w: 7.2, keep: (x, z) => clearOf(roads, x, z, 1.3) && V.every(([a, b, r]) => Math.hypot(x - a, z - b) > r) && !(Math.abs(x - S[0]) < 14 && Math.abs(z - S[1]) < 12) });
    for (const [x, y, z] of k.beds) { if (k.R() < 0.22) k.tree(x + 3.6, k.top(x + 3.6, z + 2.6), z + 2.6, lerp(1.4, 2.3, k.R()), 2.2); else if (k.R() < 0.10) k.house(x, y + 0.1, z, 1.4, 1.4, 1.1, 0.1, 2.3); }
    k.traffic(road, { n: 5, w: 3, lanes: 1, speed: 3, after: 2.8, big: 0.3 }); k.traffic(lane, { n: 3, w: 2.4, lanes: 1, speed: 2.4, after: 2.8, big: 0.2 });
  };
  k.view = { yaw: 0.30, pitch: 0.50, dist: 262, at: [0, 0, 2], fov: 0.42 };
  k.notes = [['HT line', () => [16, k.top(16, 10) + 12.6, 10]], ['Substation', () => [-24, k.top(-24, 8) + 6.4, 8]], ['LT lines into the villages', () => [-8, k.top(-8, 38) + 3.6, 38]]];
  return k;
}

/* ---- 5. a new line through ravine country: two lanes with paved shoulders, straightened where the old road wound ---- */
export function bhind() {
  const k = new Kit({ r: 60, seed: 71, step: 1.05 }), river = line([[-70, -30], [-46, -44], [-14, -40], [14, -50], [40, -42], [70, -54]]);
  const g = (x, z) => { const q = river.near(x, z).d, a = Math.abs(noise(x / 25 + 11, z / 25 + 4) * 2 - 1), b = Math.abs(noise(x / 11.5 + 2, z / 11.5 + 9) * 2 - 1), deep = 1 - smooth(16, 50, q) * 0.62, plain = smooth(24, 52, z); const top = 12.6 - 1.2 * noise(x / 30, z / 30); const cut = (1 - smooth(0.02, 0.36, a)) * 9.5 * lerp(deep, 0.12, plain) + (1 - smooth(0.02, 0.42, b)) * 4.2 * lerp(deep, 0.10, plain); return Math.max(0.4, lerp(0, top - cut, smooth(4.5, 21, q))); };
  k.ground = { h: g }; k.water = 1.15; k.clock = 4.8; k.stack = 0.075; k.span = 3.0; k.low = '#a97a49'; k.high = '#e6cda1'; k.base = -0.6; k.cells = 170;
  const way = line([[-66, 18], [-42, 14], [-18, 4], [6, 2], [28, 10], [46, 6], [66, -6]]).drape((x, z) => 11.9, 10, 0.2), old = line([[-66, 26], [-50, 27], [-40, 20], [-31, 24], [-22, 17], [-13, 21], [-5, 13], [4, 18], [13, 12], [21, 19], [31, 16], [38, 20], [48, 13], [66, 10]]).drape(g, 3, 0.16);
  k.road(way, { w: 4.0, t0: 1.1, t1: 3.0, median: false }); k.strip(old, 1.1, R.dashes, { t0: 0.7, t1: 1.8, thick: 0.05, up: 0.12 });
  k.after = () => {
    plinth(k); const q = k.R, roads = [[way, 2.6]];
    town(k, { x: -34, z: 40, r: 11, turn: 0.3, keep: (x, z) => clearOf(roads, x, z, 1.2), tall: 0.4, at: 1.9 }); town(k, { x: 44, z: 26, r: 8, turn: -0.2, keep: (x, z) => clearOf(roads, x, z, 1.2), tall: 0.2, at: 2.0 });
    fields(k, { turn: 0.24, w: 7.6, keep: (x, z) => z > 20 && clearOf(roads, x, z, 1.5) && Math.hypot(x + 34, z - 40) > 11 && Math.hypot(x - 44, z - 26) > 8 });
    for (let i = 0; i < 300; i++) { const a = q() * TAU, r = Math.sqrt(q()) * 57, x = Math.cos(a) * r, z = Math.sin(a) * r, y = k.top(x, z); if (y < 2 || !clearOf(roads, x, z, 0.8) || noise(x / 15 + 3, z / 15) < 0.50 || z > 24) continue; k.tree(x, y, z, lerp(1.1, 2.1, q()), 1.9 + q() * 0.9); }
    for (const [x, y, z] of k.beds) if (q() < 0.4) k.tree(x + 3.9, k.top(x + 3.9, z + 2.9), z + 2.9, lerp(1.4, 2.4, q()), 2.4);
    for (let s = 2; s < way.L - 2; s += 2.2) for (const e of [-1, 1]) { const c = way.at(s, e * 2.3); if (c.y - k.top(c.x, c.z) > 1.6) k.put('box', [c.x, c.y + 0.42, c.z], [0.12, 0.7, 2.1], qYaw(c.yaw), '#f7eedd', 0, 2.6 + s / way.L * 0.5, 0.3, 2); }
    // a boat for scale
    k.put('box', [10, 1.4, -45], [1.1, 0.5, 3.6], qYaw(1.3), '#8a5a34', M.wood, 2.4, 0.4, 4); k.put('box', [10.2, 1.9, -45], [0.9, 0.5, 1.2], qYaw(1.3), '#f4ead6', 0, 2.5, 0.4, 4);
    k.traffic(way, { n: 7, w: 3.8, lanes: 1, speed: 5.4, after: 3.2, big: 0.5 });
  };
  k.view = { yaw: 0.52, pitch: 0.47, dist: 264, at: [0, 1, 1], fov: 0.42 };
  k.notes = [['Ater realignment', () => { const c = way.at(way.L * 0.57); return [c.x, c.y + 0.4, c.z]; }], ['Bhind bypass', () => { const c = way.at(way.L * 0.24); return [c.x, c.y + 0.4, c.z]; }], ['Bhind', () => [-34, k.top(-34, 40) + 4, 40]]];
  return k;
}
export const ORDER = ['amritsar', 'raebareli', 'jhansi', 'rdss', 'bhind'];
