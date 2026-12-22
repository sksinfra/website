/*
 * Farmland, drawn once at the start: two kilometres of small holdings that repeat without a seam, one metre to the pixel.
 * Blocks of strips, each with its own crop, rows and age; earth banks between them, tracks and trees around the blocks.
 */
import { clamp, lerp, rng } from './math.js';

export const FARM = 2048, TURN = 0.31;                 // the side of the tile, and how far its rows are turned from the map's axes
const CROPS = [                                       // colour, how common, how strongly the rows show
  ['#56692f', 20, 0.05], ['#4c5f2b', 18, 0.06], ['#637442', 12, 0.05], ['#70793f', 9, 0.05], ['#3f5227', 10, 0.10], ['#96894a', 5, 0.08],
  ['#8f7f58', 8, 0.10], ['#a3926a', 4, 0.08], ['#6d5641', 8, 0.15], ['#5b4836', 6, 0.17], ['#7a7350', 7, 0.06],
];
const total = CROPS.reduce((a, c) => a + c[1], 0);

export function makeFarm(px = 2048) {
  const R = rng(4127), k = px / FARM, c = document.createElement('canvas'), g = c.getContext('2d'), spots = [], n = 7, cell = FARM / n;
  c.width = c.height = px;
  g.scale(k, k);
  g.fillStyle = '#5f6538'; g.fillRect(0, 0, FARM, FARM);
  const jit = Array.from({ length: n * n }, () => [(R() - 0.5) * 0.46, (R() - 0.5) * 0.46]), m = (i) => ((i % n) + n) % n;
  const P = (i, j) => { const q = jit[m(j) * n + m(i)]; return [(i + q[0]) * cell, (j + q[1]) * cell]; };
  const mixP = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  const wrap = (pts, draw) => {                       // whatever crosses an edge is drawn again on the other side
    const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0])), y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
    for (const dx of [-FARM, 0, FARM]) for (const dy of [-FARM, 0, FARM]) {
      if (x1 + dx < -8 || x0 + dx > FARM + 8 || y1 + dy < -8 || y0 + dy > FARM + 8) continue;
      g.save(); g.translate(dx, dy); draw(); g.restore();
    }
  };
  const trace = (pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); };
  const field = (q, along) => {
    let r = R() * total, crop = CROPS[0]; for (const t of CROPS) { if ((r -= t[1]) < 0) { crop = t; break; } }
    const a = along ? Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]) : Math.atan2(q[3][1] - q[0][1], q[3][0] - q[0][0]);
    const cx = (q[0][0] + q[2][0]) / 2, cy = (q[0][1] + q[2][1]) / 2, len = Math.hypot(q[2][0] - q[0][0], q[2][1] - q[0][1]), gap = 2.3 + R() * 1.6, tone = (R() - 0.5) * 0.22, soft = Array.from({ length: 4 }, () => [R() - 0.5, R() - 0.5, 0.2 + R() * 0.4, R() < 0.5]);
    wrap(q, () => {
      g.save(); trace(q); g.fillStyle = crop[0]; g.fill(); g.clip();
      g.fillStyle = tone > 0 ? `rgba(255,245,200,${tone})` : `rgba(10,20,5,${-tone})`; g.fillRect(cx - len, cy - len, len * 2, len * 2);
      for (const [u, v, w, dark] of soft) { const x = cx + u * len * 0.8, y = cy + v * len * 0.8, h = g.createRadialGradient(x, y, 0, x, y, len * w); h.addColorStop(0, dark ? 'rgba(20,30,8,.20)' : 'rgba(214,200,140,.13)'); h.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = h; g.fillRect(cx - len, cy - len, len * 2, len * 2); }
      g.translate(cx, cy); g.rotate(a); g.strokeStyle = `rgba(18,16,6,${crop[2]})`; g.lineWidth = gap * 0.42; g.beginPath();
      for (let y = -len * 0.6; y < len * 0.6; y += gap) { g.moveTo(-len, y); g.lineTo(len, y + (R() - 0.5) * 0.6); }
      g.stroke(); g.restore();
      trace(q); g.strokeStyle = '#7d8150'; g.lineWidth = 1.7; g.stroke(); g.strokeStyle = 'rgba(40,46,18,.5)'; g.lineWidth = 0.6; g.stroke();
    });
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const A = P(i, j), B = P(i + 1, j), C = P(i + 1, j + 1), D = P(i, j + 1), at = (u, v) => mixP(mixP(A, B, u), mixP(D, C, u), v), along = R() < 0.5;
    const cols = 2 + Math.floor(R() * 2), cut = [0]; for (let q = 1; q < cols; q++) cut.push((q + (R() - 0.5) * 0.36) / cols); cut.push(1);
    for (let q = 0; q < cols; q++) {
      const rows = 4 + Math.floor(R() * 6), row = [0]; for (let w = 1; w < rows; w++) row.push((w + (R() - 0.5) * 0.5) / rows); row.push(1);
      for (let w = 0; w < rows; w++) {
        const [u0, u1, v0, v1] = [cut[q], cut[q + 1], row[w], row[w + 1]];
        field(along ? [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)] : [at(v0, u0), at(v0, u1), at(v1, u1), at(v1, u0)], true);
        if (R() < 0.16) { const p = along ? at(lerp(u0, u1, R()), v0) : at(v0, lerp(u0, u1, R())); spots.push([p[0], p[1], 0.7 + R() * 0.5]); }
      }
    }
  }
  // tracks round the blocks, with trees along them
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (const [a, b] of [[P(i, j), P(i + 1, j)], [P(i, j), P(i, j + 1)]]) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, w = R() < 0.4 ? 4.2 : 2.6, bow = (R() - 0.5) * 16, full = R();
    const mid = [(a[0] + b[0]) / 2 + nx * bow, (a[1] + b[1]) / 2 + ny * bow], on = (t) => { const p = mixP(a, mid, t), q = mixP(mid, b, t); return mixP(p, q, t); };
    wrap([a, b, mid], () => {
      const line = (style, width) => { g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(...mid, ...b); g.strokeStyle = style; g.lineWidth = width; g.stroke(); };
      line('#5d6636', w + 5); line('#94805d', w); line('rgba(92,98,54,.55)', w * 0.22);
    });
    for (let q = 6; q < l - 6;) {
      q += full < 0.45 ? 6 + R() * 9 : 16 + R() * 46;
      const p = on(clamp(q / l)), side = R() < 0.5 ? -1 : 1, o = (w / 2 + 2 + R() * 2.4) * side, x = p[0] + nx * o, y = p[1] + ny * o, r = 0.65 + R() * 0.65;
      spots.push([x, y, r]);
      wrap([[x - 5, y - 5], [x + 5, y + 5]], () => { const h = g.createRadialGradient(x, y, 0, x, y, 5.2 * r); h.addColorStop(0, 'rgba(26,34,12,.62)'); h.addColorStop(1, 'rgba(26,34,12,0)'); g.fillStyle = h; g.fillRect(x - 6, y - 6, 12, 12); });
    }
  }
  return { canvas: c, spots };
}
/** From the tile to the map, for the copy at (i, j). */
export const farmToMap = (x, y, i, j) => { const u = x + i * FARM, v = y + j * FARM, c = Math.cos(TURN), s = Math.sin(TURN); return [c * u - s * v, s * u + c * v]; };
export const mapToFarm = (x, z) => { const c = Math.cos(TURN), s = Math.sin(TURN); return [(c * x + s * z) / FARM, (-s * x + c * z) / FARM]; };
