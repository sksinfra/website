/* Who carries what, drawn as strands. Every strand is a share of the responsibility for one asset. It runs through the four stages
   of the asset's life and swings to whoever carries it there: the upper bank is SKS, the lower bank is the authority. */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, soft = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, both = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/* share carried by SKS: before the start, Design, Finance, Build, early and late in Operate & maintain, after the end */
export const MODELS = { epc: [0, 1, 0, 1, 1, 0, 0], ham: [0, 1, 0.5, 1, 1, 1, 0], bot: [0, 1, 1, 1, 1, 1, 0], item: [0, 0, 0, 1, 0, 0, 0] };

export class Stream {
  constructor(canvas, { n = 84, margin = 64, reduce = false } = {}) {
    Object.assign(this, { canvas, c: canvas.getContext('2d'), n, margin, reduce, t: 0, name: 'epc', at: -9, plucks: [], show: 0 }); const h = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
    this.s = Array.from({ length: n }, (_, i) => ({ u: i / (n - 1), a: h(i), b: h(i + 500), c: h(i + 900) })); this.resize(); this.y = this.lay('epc'); this.old = this.y;
    canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, p = this.last; this.last = [x, y]; if (p && Math.abs(y - p[1]) + Math.abs(x - p[0]) > 2) { this.plucks.push({ x, y, v: clamp((y - p[1]) / 14, -1, 1), t: this.t }); if (this.plucks.length > 9) this.plucks.shift(); } }); canvas.addEventListener('pointerleave', () => { this.last = null; });
  }
  resize() { const r = this.canvas.getBoundingClientRect(), d = Math.min(2, this.dpr ?? devicePixelRatio); this.w = r.width; this.h = r.height; this.d = d; const W = Math.round(r.width * d), H = Math.round(r.height * d); if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    const m = this.margin, w = (this.w - 2 * m) / 4, X = (k) => m + w * k; this.gap = Math.min(1.9, this.h * (m < 40 ? 0.32 : 0.36) / this.n); this.top = this.h * 0.25; this.low = this.h * 0.75;
    this.knots = [[-40, -10], [X(0.24), X(0.76)], [X(1.30), X(1.70)], [X(2.24), X(2.76)], [X(3.12), X(3.34)], [X(3.72), X(3.90)], [this.w + 10, this.w + 40]]; if (m < 40) { this.knots[0] = [-30, -14]; this.knots[5] = [X(3.76), X(3.92)]; } if (this.y) this.y = this.old = this.lay(this.name); }
  /** Where each strand is at each knot. */
  lay(name) { const { n, gap } = this; return this.s.map((s, i) => MODELS[name].map((q) => { const k = Math.round(q * n), up = i < k, m = up ? k : n - k, r = up ? i : i - k; return (up ? this.top : this.low) + (r - (m - 1) / 2) * gap; })); }
  now() { const e = (this.t - this.at) / 1.25; if (e >= 1.6) return this.y; return this.y.map((v, i) => v.map((q, k) => mix(this.old[i][k], q, both((e - this.s[i].a * 0.10 - k * 0.05) / 0.85)))); }
  set(name) { if (name === this.name) return; this.old = this.now(); this.name = name; this.y = this.lay(name); this.at = this.reduce ? -99 : this.t; }
  frame(t) {
    this.t = t; const { c, d, w, h, knots: K } = this, Y = this.now(), N = Math.max(60, Math.round(w / 13)); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); c.lineCap = 'round'; c.lineJoin = 'round'; this.plucks = this.plucks.filter((p) => t - p.t < 1.6);
    const A = [rgb('#b8600c'), rgb('#f0ac45')], B = [rgb('#12343b'), rgb('#5b9aa0')], col = (y, s, a) => { const f = soft((y - this.top) / (this.low - this.top)), k = s.b; return `rgba(${[0, 1, 2].map((i) => Math.round(mix(mix(A[0][i], A[1][i], k), mix(B[0][i], B[1][i], k * 0.8), f))).join()},${a})`; };
    const end = this.show * (w + 80) - 40;
    this.s.forEach((s, i) => {
      const y = Y[i], sh = (s.a - 0.5) * w * 0.028, pts = []; for (let j = 0; j <= N; j++) {
        const x = -30 + (w + 60) * j / N; if (x > end + (s.c - 0.5) * 90) break; let k = 0; while (k < 6 && x > K[k][1] + sh) k++; let v; if (k === 0) v = y[0]; else { const a = K[k - 1][1] + sh, b = K[k][0] + sh; v = x >= b ? y[k] : mix(y[k - 1], y[k], both((x - a) / (b - a))); }
        if (!this.reduce) { v += Math.sin(x * 0.0072 - t * 0.85 + s.u * 1.9) * 3.4 + Math.sin(x * 0.0031 + t * 0.52 + s.b * 6.3) * 2.0; for (const p of this.plucks) { const g = Math.exp(-(((x - p.x) / 110) ** 2)) * Math.exp(-(((v - p.y) / 60) ** 2)); if (g > 0.01) v += g * p.v * 26 * Math.exp(-(t - p.t) * 2.6) * Math.cos((t - p.t) * 15); } }
        pts.push(x, v);
      }
      if (pts.length < 4) return; const g = c.createLinearGradient(-30, 0, w + 30, 0), at = (x) => clamp((x + sh + 30) / (w + 60)); K.forEach(([a, b], k) => { g.addColorStop(at(a), col(y[k], s, 0.92)); g.addColorStop(at(b), col(y[k], s, 0.92)); if (k < 6) { const m = (b + K[k + 1][0]) / 2; g.addColorStop(at(m), col((y[k] + y[k + 1]) / 2, s, 0.92)); } });
      c.beginPath(); c.moveTo(pts[0], pts[1]); for (let j = 2; j < pts.length; j += 2) c.lineTo(pts[j], pts[j + 1]); c.lineWidth = 1.15 + s.c * 0.75; c.strokeStyle = g; c.stroke();
      if (!this.reduce && i % 3 === 0) { const L = w + 60, q = 70 + s.a * 120; c.setLineDash([q, L * (0.9 + s.b * 0.8)]); c.lineDashOffset = -(t * (120 + s.c * 90) + s.b * 3000); c.lineWidth = 1.4; c.strokeStyle = 'rgba(255,248,230,.85)'; c.stroke(); c.setLineDash([]); }
    });
  }
}
