/* India as an infographic: ten raised states, the real routes in amber, two offices from which it is all coordinated.
   The map carries no project names. One route or one dot is one project; one tick in the list is the same project. */
import { MAP } from './mapdata.js';

const UP = 1, PB = 2, MP = 3, HR = 4, RJ = 5, GJ = 6, MH = 7, BR = 8, WB = 9, OD = 10;
export const COUNTS = [10, 4, 4, 2, 1, 3, 4, 2, 1, 1];
export const ORDER = [UP, PB, MP, MH, GJ, HR, BR, RJ, WB, OD];                     // most first
const OFFICES = [['Agra', 27.18, 78.01, 'Head office', 178, -190], ['Noida', 28.57, 77.33, 'Corporate office', 146, -222]];
const SITES = [[31.63, 74.87, PB], [31.45, 74.93, PB], [31.38, 75.38, PB], [30.47, 74.52, PB], [27.09, 78.60, UP], [26.23, 81.24, UP], [25.45, 78.57, UP], [25.50, 78.69, UP], [26.56, 78.79, MP]];
const ROUTES = [
  [[RJ, GJ], [[26.00, 73.00], [25.82, 72.58], [25.35, 72.62], [25.00, 72.27], [24.75, 72.21], [24.19, 72.03]]], [[UP, BR], [[25.28, 83.12], [24.95, 84.03], [24.91, 84.18], [24.80, 85.03]]],
  [[UP], [[26.93, 81.19], [27.13, 81.96], [26.80, 82.74], [26.74, 83.40]]], [[UP, BR], [[26.74, 83.40], [26.50, 83.78], [26.22, 84.36], [25.79, 84.71]]], [[UP], [[27.83, 79.92], [27.40, 80.13], [26.83, 80.92]]],
  [[UP, HR], [[27.48, 77.67], [27.80, 77.43], [28.14, 77.33]]], [[UP], [[25.53, 81.87], [25.55, 82.31]]], [[HR], [[28.70, 76.24], [28.79, 76.14], [28.95, 76.03]], [[28.79, 76.14], [28.86, 76.42]]],
  [[MP, GJ], [[23.34, 75.05], [22.84, 74.25], [22.78, 73.62]]], [[MH], [[21.17, 73.80], [21.37, 74.24], [21.32, 74.57], [21.27, 74.66]]], [[MH, MP], [[21.05, 75.79], [21.31, 76.23], [21.82, 76.35]]],
  [[MP], [[22.61, 77.77], [22.76, 78.35], [22.95, 79.19], [23.04, 79.48]]], [[MH], [[20.67, 75.35], [21.01, 75.56], [21.05, 75.79], [20.89, 76.20], [20.79, 76.69], [20.71, 77.00], [20.86, 77.73]]],
  [[MH], [[20.55, 78.84], [20.25, 79.01], [19.95, 79.30], [19.85, 79.35]]], [[GJ], [[21.79, 71.52], [21.60, 71.22], [21.75, 70.62], [21.72, 70.57]]], [[OD], [[20.83, 83.92], [20.70, 84.20], [20.63, 84.45]]], [[WB], [[22.58, 88.34], [22.92, 88.38], [23.21, 87.97]]],
];
const NAMES = [[UP, 26.22, 79.95, 0], [PB, 30.72, 75.75, 0], [MP, 23.95, 78.6, 0], [HR, 29.42, 75.95, 0], [RJ, 27.1, 73.7, 0], [GJ, 22.95, 71.25, 0], [MH, 19.1, 76.0, 0], [BR, 26.0, 86.0, 0], [WB, 24.2, 88.05, 0], [OD, 21.55, 84.6, 0]];   // where a name has room

const D = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, out = (x) => 1 - (1 - clamp(x)) ** 3.2, both = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
const P = (lat, lon) => { const { n, F, rho0, lam0, minx, maxy, scale } = MAP.proj, rho = F / Math.pow(Math.tan(Math.PI / 4 + lat * D / 2), n), th = n * (lon * D - lam0); return [(rho * Math.sin(th) - minx) * scale, (maxy - (rho0 - rho * Math.cos(th))) * scale]; };
const hex = (h) => (h[0] === '#' ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : h.match(/\d+/g).map(Number)), blend = (a, b, t) => { const p = hex(a), q = hex(b); return `rgb(${p.map((v, i) => Math.round(mix(v, q[i], t))).join()})`; };

/** An outline with its corners cut twice: it stays smooth when a state is brought close. */
function round(d, times = 2) {
  return d.split('M').filter(Boolean).map((part) => { const n = part.match(/-?\d+(\.\d+)?/g).map(Number); let p = []; for (let i = 0; i < n.length; i += 2) p.push([n[i], n[i + 1]]); if (p.length > 2) for (let k = 0; k < times; k++) p = p.flatMap((a, i) => { const b = p[(i + 1) % p.length]; return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]]; }); return 'M' + p.map((q) => q[0].toFixed(2) + ',' + q[1].toFixed(2)).join('L') + 'Z'; }).join('');
}
/** A soft curve through points, as evenly spaced samples with their running length. */
function trace(ll) {
  const p = ll.map(([a, b]) => P(a, b)), o = [];
  for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] ?? p[i], b = p[i], c = p[i + 1], d = p[i + 2] ?? c; for (let j = 0; j < 14; j++) { const t = j / 14, u = 1 - t, c1 = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6], c2 = [c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6]; o.push([0, 1].map((k) => u * u * u * b[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * c[k])); } }
  o.push(p[p.length - 1]); let l = 0; const at = o.map((q, i) => (l += i ? Math.hypot(q[0] - o[i - 1][0], q[1] - o[i - 1][1]) : 0)); return { p: o, at, len: l };
}
/** One state as a plate for a small drawing: its outline, its box, and the offices standing on it. */
export function plate(id) { const d = MAP.stateOutlines[id - 1], n = d.match(/-?\d+(\.\d+)?/g).map(Number), xs = n.filter((_, k) => k % 2 === 0), ys = n.filter((_, k) => k % 2); return { d: round(d), box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], at: Object.fromEntries(OFFICES.map(([name, a, b]) => [name, P(a, b)])) }; }
const TINT = { 1: '#235059', 2: '#285a63', 3: '#2f6670', 4: '#36737d', 10: '#47909a' };

export class India {
  constructor(canvas, { onHover, onPick, reduce = false } = {}) {
    Object.assign(this, { canvas, c: canvas.getContext('2d'), onHover, onPick, reduce, picked: 0, hot: 0, mark: -1, start: null, t: 0, room: { x: 0.40, y: 0.02, w: 0.58, h: 0.96 } });
    this.land = new Path2D(round(MAP.outline)); this.dots = new Path2D(); this.lat = new Path2D();
    MAP.rows.forEach((row, r) => { const y = (r + 0.5) * MAP.dy, x0 = (r % 2 ? MAP.dx / 2 : 0) + MAP.dx / 4; for (let i = 0; i < row.length; i++) if (row[i] === '0') { const x = x0 + i * MAP.dx; this.dots.moveTo(x + 1.55, y); this.dots.arc(x, y, 1.55, 0, 6.3); } });
    for (let a = 0; a <= 45; a += 5) for (let b = 50; b <= 112; b += 1) { const [x, y] = P(a, b); b === 50 ? this.lat.moveTo(x, y) : this.lat.lineTo(x, y); }
    for (let b = 50; b <= 112; b += 5) for (let a = 0; a <= 45; a += 1) { const [x, y] = P(a, b); a ? this.lat.lineTo(x, y) : this.lat.moveTo(x, y); }
    this.offices = OFFICES.map(([name, a, b, role, dx, dy]) => ({ name, role, p: P(a, b), dx, dy }));
    this.states = MAP.states.map((name, i) => { const d = MAP.stateOutlines[i], n = d.match(/-?\d+(\.\d+)?/g).map(Number), xs = n.filter((_, k) => k % 2 === 0), ys = n.filter((_, k) => k % 2), l = NAMES.find((q) => q[0] === i + 1), box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; return { id: i + 1, name, count: COUNTS[i], path: new Path2D(round(d)), box, mid: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2], label: P(l[1], l[2]), up: 0, hot: 0, dim: 0, tint: TINT[COUNTS[i]] }; });
    const far = (q) => Math.min(...this.offices.map((o) => Math.hypot(o.p[0] - q[0], o.p[1] - q[1])));
    this.marks = [...ROUTES.map(([st, ...legs]) => ({ states: st, legs: legs.map(trace) })), ...SITES.map(([a, b, s]) => ({ states: [s], site: P(a, b) }))].map((m) => ({ ...m, far: m.site ? far(m.site) : Math.min(...m.legs.flatMap((l) => [far(l.p[0]), far(l.p[l.p.length - 1])])), hot: 0, dim: 0, turn: m.legs && far(m.legs[0].p[0]) > far(m.legs[0].p[m.legs[0].p.length - 1]) }));
    this.of = this.states.map((s) => this.marks.map((m, i) => (m.states.includes(s.id) ? i : -1)).filter((i) => i >= 0).sort((a, b) => this.marks[a].far - this.marks[b].far));
    this.probe = document.createElement('canvas').getContext('2d'); this.resize();
    canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(), s = this.under(e.clientX - r.left, e.clientY - r.top); this.px = [e.clientX - r.left, e.clientY - r.top]; canvas.style.cursor = s ? 'pointer' : ''; if (s !== this.hot) this.hover(s, -1, true); });
    canvas.addEventListener('pointerleave', () => { this.px = null; this.hover(0, -1, true); }); canvas.addEventListener('click', (e) => { const r = canvas.getBoundingClientRect(), s = this.under(e.clientX - r.left, e.clientY - r.top); this.pick(s === this.picked ? 0 : s, true); });
  }
  resize() { const r = this.canvas.getBoundingClientRect(), d = Math.min(2, this.dpr ?? devicePixelRatio); this.w = r.width; this.h = r.height; const W = Math.round(r.width * d), H = Math.round(r.height * d); if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; } this.d = d; this.view = this.goal(this.picked); this.from = null; }
  goal(id) {
    const R = this.room, X = R.x * this.w, Y = R.y * this.h, W = R.w * this.w, H = R.h * this.h, whole = Math.min(W / 1060, H / 1200);
    if (!id) return { x: 512, y: 566, k: whole, X: X + W / 2, Y: Y + H / 2 }; const [a, b, c, d] = this.states[id - 1].box, k = clamp(Math.min(W * 0.74 / (c - a), H * 0.56 / (d - b)), whole * 1.2, whole * 2.9); return { x: (a + c) / 2, y: (b + d) / 2, k, X: X + W * 0.5, Y: Y + H * (this.w < 640 ? 0.40 : 0.56) };
  }
  under(x, y) { const v = this.now, X = (x - v.X) / v.k + v.x, Y = (y - v.Y) / v.k + v.y; for (const s of this.states) if (this.probe.isPointInPath(s.path, X, Y)) return s.id; return 0; }
  enter(t = this.t) { if (this.start === null) this.start = t; }
  hover(id, mark = -1, tell) { this.hot = id; this.mark = mark; if (tell) this.onHover?.(id); }
  pick(id, tell) { if (id === this.picked) return; this.from = { ...this.now, t: this.t }; this.picked = id; this.again = this.t; if (tell) this.onPick?.(id); }

  frame(t) {
    const dt = clamp(t - this.t, 0, 0.1); this.t = t; const { c, d, w, h } = this, T = this.start === null ? -1 : t - this.start, still = this.reduce;
    const to = this.goal(this.picked), e = this.from ? both((t - this.from.t) / (still ? 0.01 : 1.15)) : 1, v = this.from ? { x: mix(this.from.x, to.x, e), y: mix(this.from.y, to.y, e), k: Math.exp(mix(Math.log(this.from.k), Math.log(to.k), e)), X: mix(this.from.X, to.X, e), Y: mix(this.from.Y, to.Y, e) } : to; this.now = v; if (e >= 1) this.from = null; this.shade = mix(this.shade ?? 0, this.picked ? 1 : 0, still ? 1 : 1 - Math.exp(-dt * 4));
    const S = (p) => [(p[0] - v.x) * v.k + v.X, (p[1] - v.y) * v.k + v.Y], map = (dy = 0) => c.setTransform(d * v.k, 0, 0, d * v.k, d * (v.X - v.x * v.k), d * (v.Y - v.y * v.k + dy)), page = () => c.setTransform(d, 0, 0, d, 0, 0), ease = 1 - Math.exp(-dt * 9);
    const wave = still ? 9 : T < 0 ? 0 : T, speed = 430, reach = (far) => clamp((wave * speed - far) / 260);
    for (const s of this.states) { const on = this.picked === s.id || this.hot === s.id; s.hot = still ? +on : mix(s.hot, +on, ease); s.dim = mix(s.dim, this.picked && this.picked !== s.id ? 1 : 0, ease); s.up = reach(Math.min(...this.of[s.id - 1].map((i) => this.marks[i].far))); }
    this.marks.forEach((m, i) => { const mine = (this.picked || this.hot) && m.states.includes(this.picked || this.hot), on = this.mark >= 0 ? i === this.mark : mine; m.hot = mix(m.hot, on ? 1 : 0, ease); m.dim = mix(m.dim, (this.picked && !m.states.includes(this.picked)) || (this.mark >= 0 && !on) ? 1 : 0, ease); });

    page(); c.clearRect(0, 0, w, h); c.lineJoin = c.lineCap = 'round';
    // the sea: contour lines that follow the coast, as on an engraved chart
    map(); for (const [r, a] of [[64, 0.10], [42, 0.16], [24, 0.24], [10, 0.36]]) { c.lineWidth = r * 2; c.strokeStyle = `rgba(150,200,200,${a})`; c.stroke(this.land); c.globalCompositeOperation = 'destination-out'; c.lineWidth = r * 2 - 1.5 / v.k * 1.4; c.strokeStyle = '#000'; c.stroke(this.land); c.globalCompositeOperation = 'source-over'; }
    { page(); c.globalCompositeOperation = 'destination-in'; const a = S([0, 520])[1], b = S([0, 660])[1], g = c.createLinearGradient(0, a, 0, b); g.addColorStop(0, '#0000'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; }
    map(); c.lineWidth = 1 / v.k; c.strokeStyle = 'rgba(160,205,205,.085)'; c.stroke(this.lat);
    // the land
    c.fillStyle = '#143439'; c.fill(this.land); c.fillStyle = 'rgba(128,178,178,.30)'; c.fill(this.dots); c.lineWidth = 1.1 / v.k; c.strokeStyle = 'rgba(150,196,196,.42)'; c.stroke(this.land);
    // waves of coordination from the two offices
    if (!still && T >= 0) { const every = 7.5, n = T % every, R = n * 330; c.save(); map(); c.clip(this.land); this.offices.forEach((o) => { for (const q of [0, 34, 68]) { const r = R - q; if (r > 2) { c.beginPath(); c.arc(o.p[0], o.p[1], r, 0, 6.3); c.lineWidth = (q ? 1 : 1.7) / v.k; c.strokeStyle = `rgba(255,226,176,${(q ? 0.16 : 0.42) * (1 - smooth(120, 900, r))})`; c.stroke(); } } }); c.restore(); }
    // the ten states: raised plates, the nearer edge in shadow
    const tall = clamp(v.k * 9, 4, 12); for (const s of [...this.states].sort((a, b) => a.mid[1] - b.mid[1] + (a.hot - b.hot) * 400)) {
      const u = out(s.up) * (1 + 0.5 * Math.sin(Math.min(1, s.up) * Math.PI) * 0.6), H = u * tall * (1 + s.hot * 1.1); s.z = H; if (u <= 0.001) continue; c.globalAlpha = 1; map(H * 0.55); c.fillStyle = 'rgba(3,14,17,.34)'; c.fill(s.path);
      const face = blend(blend(s.tint, '#f3e4ca', s.hot), '#1b4047', s.dim * 0.62), side = blend('#0c272c', '#a4762f', s.hot * 0.9); c.fillStyle = side; for (let y = 0; y < H; y += 1.1) { map(-y); c.fill(s.path); } map(-H); c.fillStyle = face; c.fill(s.path); c.lineWidth = 1 / v.k; c.strokeStyle = `rgba(255,246,226,${0.24 + 0.3 * s.hot - 0.12 * s.dim})`; c.stroke(s.path);
    }
    // routes and sites
    const zoom = clamp(v.k / 0.72, 0.8, 1.9), line = (l, a, b, w2, col) => { if (b <= a) return; const A = a * l.len, B = b * l.len; c.beginPath(); let on = false; for (let i = 0; i < l.p.length; i++) { const q = l.at[i]; if (q < A) { if (i + 1 < l.p.length && l.at[i + 1] > A) { const f = (A - q) / (l.at[i + 1] - q); c.moveTo(mix(l.p[i][0], l.p[i + 1][0], f), mix(l.p[i][1], l.p[i + 1][1], f)); on = true; } continue; } if (q > B) { const f = (B - l.at[i - 1]) / (q - l.at[i - 1]); c.lineTo(mix(l.p[i - 1][0], l.p[i][0], f), mix(l.p[i - 1][1], l.p[i][1], f)); break; } on ? c.lineTo(...l.p[i]) : c.moveTo(...l.p[i]); on = true; } c.lineWidth = w2 / v.k; c.strokeStyle = col; c.stroke(); };
    const dot = (p, r, fill, ring, rw) => { c.beginPath(); c.arc(p[0], p[1], r / v.k, 0, 6.3); if (rw) { c.lineWidth = rw / v.k; c.strokeStyle = ring; c.stroke(); } c.fillStyle = fill; c.fill(); };
    this.marks.forEach((m, i) => {
      const s = this.states[(m.states.includes(this.picked) ? this.picked : m.states[0]) - 1], again = this.picked && m.states.includes(this.picked) && !still ? out((t - this.again - 0.35 - this.of[this.picked - 1].indexOf(i) * 0.09) / 0.9) : 1, p = Math.min(out(reach(m.far) * 1.0), again), hot = Math.max(m.hot, 0), z = Math.max(...m.states.map((q) => this.states[q - 1].z ?? 0)) , paper = s.hot; if (p <= 0) return;
      map(-z); c.globalAlpha = 1 - 0.72 * m.dim; const amber = blend('#e9a13b', '#ffb84d', hot * 0.5), dark = blend('#0b2429', '#17393f', paper), W = (3.1 + hot * 1.3) * zoom;
      if (m.site) { const r = (4.6 + hot * 1.6) * zoom * p; if (!still && T > 0) { const q = ((t * 0.45 + i * 0.37) % 1); c.beginPath(); c.arc(m.site[0], m.site[1], (r + q * 13 * zoom) / v.k, 0, 6.3); c.lineWidth = 1.4 / v.k; c.strokeStyle = paper > 0.5 ? `rgba(23,57,63,${0.5 * (1 - q)})` : `rgba(255,206,130,${0.55 * (1 - q)})`; c.stroke(); } dot(m.site, r, amber, dark, 4.2 * zoom * p); return; }
      for (const l of m.legs) { const a = m.turn ? 1 - p : 0, b = m.turn ? 1 : p; line(l, a, b, W + 4.4 * zoom, dark); line(l, a, b, W, amber); }
      if (!still && p >= 1) { const l = m.legs[0], q = ((t * (0.30 + hot * 0.12) + i * 0.29) % 1.5) / 1.1, tail = Math.min(0.55, 34 / l.len); c.save(); if (paper < 0.5) c.globalCompositeOperation = 'lighter'; for (let j = 0; j < 7; j++) { const a = q - tail * (1 - j / 7), b = q - tail * (1 - (j + 1) / 7), f = (j + 1) / 7, A = m.turn ? 1 - b : a, B = m.turn ? 1 - a : b; line(l, clamp(A), clamp(B), W * (0.6 + 0.5 * f), `rgba(255,240,206,${f * 0.85})`); } c.restore(); c.globalAlpha = 1 - 0.72 * m.dim; }
      if (p >= 0.98) for (const l of m.legs) for (const q of [l.p[0], l.p[l.p.length - 1]]) dot(q, 3.0 * zoom, '#fff4dc', dark, 3.2 * zoom);
    });
    c.globalAlpha = 1; page();
    // names
    c.textAlign = 'center'; c.textBaseline = 'middle'; const size = clamp(12.5 * (v.k / 0.7), 10.5, 19); for (const s of this.states) { const a = out(s.up * 1.2 - 0.2) * (1 - 0.72 * s.dim) * (this.picked === s.id ? 1 - e : 1); if (a <= 0.01) continue; const [x, y] = S(s.label); c.globalAlpha = a; c.font = `600 ${size}px "Hanken Grotesk", sans-serif`; c.lineWidth = 3.4; c.strokeStyle = blend(blend(s.tint, '#f3e4ca', s.hot), '#1b4047', s.dim * 0.62); const n = s.name.split(' '), two = n.length > 1 && s.box[2] - s.box[0] < 260; (two ? n : [s.name]).forEach((q, j) => { const Y = y - s.z + (two ? (j - 0.5) * size * 1.12 : 0); c.strokeText(q, x, Y); c.fillStyle = blend('#eef3ea', '#17393f', s.hot); c.fillText(q, x, Y); }); }
    c.globalAlpha = 1;
    // the offices
    const go = still ? 1 : out((T - 0.15) / 0.8); if (go > 0) for (const o of this.offices) {
      const s = this.states[0], [x, y0] = S(o.p), y = y0 - (s.z ?? 0), f = clamp(1 - 0.25 * (this.picked ? 1 : 0)) * go, slim = this.w < 640 && !this.picked, X = x + (slim ? (o.name === 'Agra' ? 84 : 54) : o.dx * clamp(v.k, 0.4, 0.9)) * go, lift = (q) => S(q.p)[1] - (s.z ?? 0) + q.dy * clamp(v.k, 0.4, 0.9) * go, Y = slim ? y + (o.name === 'Agra' ? -56 : -100) * go : o.name === 'Agra' ? Math.max(lift(o), lift(this.offices[1]) + 50 * go) : lift(o), left = o.dx < 0; c.globalAlpha = go;
      if (!still) for (const q of [0, 0.5]) { const a = (t * 0.4 + q) % 1; c.beginPath(); c.arc(x, y, 6 + a * 22, 0, 6.3); c.lineWidth = 1.5; c.strokeStyle = `rgba(255,244,220,${0.5 * (1 - a)})`; c.stroke(); }
      if (this.picked === UP && this.w < 640) { c.font = '500 18px "Newsreader", serif'; c.textAlign = 'right'; c.fillStyle = '#fff4dc'; c.globalAlpha = go * e; c.fillText(o.name, x - (o.name === 'Agra' ? 36 : 13), y); c.textAlign = 'center'; } else if (!this.picked || this.picked === UP) { c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.lineWidth = 3.6; c.strokeStyle = 'rgba(9,32,37,.6)'; c.stroke(); c.lineWidth = 1.3; c.strokeStyle = 'rgba(255,244,220,.85)'; c.stroke(); c.textAlign = left ? 'right' : 'left'; const g = left ? -9 : 9; c.fillStyle = '#fff4dc'; const small = this.w < 640; c.font = `500 ${small ? 20 : 25}px "Newsreader", serif`; c.globalAlpha = f; c.fillText(o.name, X + g, Y - 9); c.font = `500 ${small ? 12.5 : 13.5}px "Hanken Grotesk", sans-serif`; c.fillStyle = '#a9c4bf'; c.fillText(o.role, X + g, Y + 12); }
      c.globalAlpha = go; c.beginPath(); c.arc(x, y, 7.4, 0, 6.3); c.fillStyle = '#0b2429'; c.fill(); c.beginPath(); c.arc(x, y, 5.4, 0, 6.3); c.fillStyle = '#fff4dc'; c.fill(); c.beginPath(); c.arc(x, y, 2.4, 0, 6.3); c.fillStyle = '#17393f'; c.fill();
    }
    // while one state is close, the map makes way for the list beside it
    if (this.shade > 0.01) { const low = this.w < 640, a = low ? this.h * 0.80 : this.room.x * this.w * 0.93, b = low ? this.h * 0.60 : this.room.x * this.w * 1.22, g = low ? c.createLinearGradient(0, a, 0, b) : c.createLinearGradient(a, 0, b, 0); g.addColorStop(0, `rgba(0,0,0,${(0.94 * this.shade).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 1; c.globalCompositeOperation = 'destination-out'; c.fillStyle = g; low ? c.fillRect(0, b, this.w, this.h - b) : c.fillRect(0, 0, b, this.h); c.globalCompositeOperation = 'source-over'; }
    c.globalAlpha = 1;
  }
}
