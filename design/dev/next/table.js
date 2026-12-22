/* A table with four sides, under one lamp, and the bridge between them. Every side is laid for the people who sit there. */
import { Kit, M, R, TAU, add, clamp, lerp, line, mul, noise, qFromUp, qMul, qYaw, rng, smooth } from './maquette.js';

const TOP = -1.5, HALF = 33;                                  // the table's surface, and half its width
export function table() {
  const k = new Kit({ r: 13.5, seed: 5, step: 0.62 }); k.reach = 60; k.base = -0.55; k.clock = 3.2; k.stack = 0.05; k.cells = 110;
  const gorge = line([[-2, -18], [1.5, -8], [-1.2, 0], [1.2, 8], [-1, 18]]);
  k.ground = { h: (x, z) => { const d = Math.abs(gorge.near(x, z).d); return 5.6 * smooth(1.6, 7.4, d + 1.3 * (noise(x / 3.2, z / 3.2) - 0.5)) + 0.9 * noise(x / 5 + 3, z / 5) * smooth(4, 8, d) - 0.2; } }; k.water = 0.3; k.low = '#a07447'; k.high = '#e6cda1'; k.sea = '#0f434c';
  Object.assign(k, { back: [0.052, 0.140, 0.158], spot: 58, sun: (() => { const l = Math.hypot(0.16, 1, 0.12); return [0.16 / l, 1 / l, 0.12 / l]; })(), cone: 1.42, aim: [0, -4, 0], sunCol: [3.7, 2.85, 1.95], skyCol: [0.165, 0.245, 0.262], bounce: [0.16, 0.135, 0.105], shine: [0.34, 0.36, 0.35], expo: 0.60, contact: 2.4, hue: 0.6, wallLow: -1, wallHigh: 9, floor: TOP });
  const y0 = 7.0, deck = line([[-16, 0], [16, 0]]).drape(() => y0, 2, 0); k.strip(deck, 1.7, R.road, { t0: 1.0, t1: 1.8, thick: 0.34 }); for (const s of [-1, 1]) k.strip(deck, 0.12, R.kerb, { off: s * 0.88, up: 0.10, thick: 0.5, t0: 1.1, t1: 1.9 });
  k.after = () => {
    const q = rng(9), W = (yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); return (u, v) => [u * c + v * s, -u * s + v * c]; };
    // room and table
    k.box(0, TOP - 17.4, 0, 420, 1, 420, 0, '#1c4a52', M.floor, 0, 0.01); k.box(0, TOP - 1.7, 0, HALF * 2, 1.7, HALF * 2, 0, '#8b5a36', M.table, 0, 0.01); k.box(0, TOP - 2.9, 0, HALF * 2 - 5, 1.2, HALF * 2 - 5, 0, '#3b2618', M.wood, 0, 0.01);
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.bar([a * 27, TOP - 2.8, b * 27], [a * 29, TOP - 16.4, b * 29], 2.2, '#3b2618', M.wood, 0, 0.01, 0, 'cyl');
    k.put('disc', [0, k.base - 0.5, 0], [29.2, 0.9, 29.2], null, '#1b4047', 0, 0, 0.4, 0, TOP); k.put('disc', [0, k.base - 0.03, 0], [28.2, 0.12, 28.2], null, '#dd8420', M.metal, 0.1, 0.4, 0, TOP);
    // the bridge
    for (const [i, x] of [-7.4, 0, 7.4].entries()) {
      const t = 0.9 + i * 0.12, g = Math.min(k.top(x, 0), 4), top = y0 + 6.4; for (const e of [-1, 1]) { k.bar([x, g, e * 0.75], [x, y0 - 0.4, e * 0.75], 0.42, '#f6eddb', 0, t, 0.4, 0, 'box'); k.bar([x, y0 - 0.4, e * 1.12], [x, y0 + 3.6, e * 0.32], 0.26, '#fbf5e8', 0, t + 0.2, 0.4, 0, 'box'); } k.bar([x, y0 + 3.3, 0], [x, top, 0], 0.34, '#fbf5e8', 0, t + 0.35, 0.4, 0, 'box');
      for (let j = 0; j < 8; j++) for (const e of [-1, 1]) for (const z of [-0.12, 0.12]) k.bar([x + e * (0.7 + j * 0.42), y0 + 0.05, z], [x, y0 + 3.8 + j * 0.32, z * 0.6], 0.045, '#fff6e2', M.metal, t + 0.7 + j * 0.04, 0.3);
    }
    for (let i = 0; i < 90; i++) { const a = q() * TAU, r = Math.sqrt(q()) * 12.6, x = Math.cos(a) * r, z = Math.sin(a) * r, y = k.top(x, z); if (y < 1 || Math.abs(z) < 1.6 || noise(x / 3.4, z / 3.4) < 0.44) continue; k.tree(x, y, z, lerp(0.5, 0.95, q()), 1.3 + q() * 0.6); }
    k.traffic(deck, { n: 6, w: 1.7, speed: 1.5, after: 2.0, lanes: 1, big: 0.5 }); k.movers.forEach((v) => (v.small = 0.36));

    const lay = (i, set) => { const yaw = i * Math.PI / 2, P = W(yaw), t0 = 0.5 + i * 0.12; set({
      t: t0, box: (u, h, v, w, H, d, a, col, mat, dt = 0) => { const [x, z] = P(u, v); k.put('box', [x, TOP + h + H / 2, z], [w, H, d], qYaw(yaw + a), col, mat, t0 + dt, 0.55, 9, 0); },
      sheet: (u, h, v, w, d, a, cell, dt = 0) => { const [x, z] = P(u, v); k.put('box', [x, TOP + h + 0.04, z], [w, 0.07, d], qYaw(yaw + a), '#fbf3e0', M.drawing, t0 + dt, 0.6, 7, cell); },
      solid: (shape, u, h, v, size, rot, col, mat, dt = 0) => { const [x, z] = P(u, v); k.put(shape, [x, TOP + h, z], size, qMul(qYaw(yaw), rot ?? [0, 0, 0, 1]), col, mat, t0 + dt, 0.55, 9, 0); },
      bar: (a, b, w, col, mat, dt = 0, shape = 'cyl') => { const [x, z] = P(a[0], a[2]), [X, Z] = P(b[0], b[2]); k.bar([x, TOP + a[1], z], [X, TOP + b[1], Z], w, col, mat, t0 + dt, 0.55, 9, shape); },
    });
    // a chair, pushed back a little
    const [cx, cz] = P(0, HALF + 10), Q = qYaw(yaw); const c = (u, h, v, w, H, d, col, mat, rot = 0) => { const [x, z] = P(u, HALF + 10 + v); k.put('box', [x, TOP + h, z], [w, H, d], qMul(Q, [Math.sin(rot / 2), 0, 0, Math.cos(rot / 2)]), col, mat, 0, 0.01); }; const hue = ['#a5623a', '#2b6168', '#a5623a', '#2b6168'][i];
    c(0, -7.4, 0, 11, 1.7, 10.6, hue, M.leather); c(0, -1.1, 5.6, 10.8, 10.4, 1.5, hue, M.leather, 0.14); for (const e of [-1, 1]) { c(e * 5.9, -4.2, 0.6, 0.8, 0.6, 9.2, '#2a1c12', M.wood); c(e * 5.9, -10, -3.6, 0.75, 12, 0.75, '#2a1c12', M.wood); c(e * 5.9, -9, 4.6, 0.75, 14, 0.75, '#2a1c12', M.wood); } };
    const pen = (o, u, v, a, col = '#17393f') => { const c = Math.cos(a), s = Math.sin(a); o.bar([u - c * 1.7, 0.24, v - s * 1.7], [u + c * 1.5, 0.24, v + s * 1.5], 0.34, col, M.metal, 0.5); o.bar([u + c * 1.5, 0.24, v + s * 1.5], [u + c * 2.1, 0.18, v + s * 2.1], 0.16, '#e8a13a', M.metal, 0.5); };
    const cup = (o, u, v) => { o.solid('cyl', u, 0.1, v, [3.4, 0.16, 3.4], null, '#fbf5e8', M.glass, 0.4); o.solid('cup', u, 0.95, v, [2.1, 1.5, 2.1], [1, 0, 0, 0], '#fbf5e8', M.glass, 0.45); o.solid('cyl', u, 1.70, v, [1.72, 0.06, 1.72], null, '#7a4320', M.water, 0.5); };

    /* 0: the authority. A bid folder, bound volumes, a stamp */
    lay(0, (o) => {
      o.box(-4.1, 0, 23, 8, 0.28, 10.8, 0.05, '#1f5159', M.leather); o.box(4.2, 0, 22.8, 8, 0.28, 10.8, 0.05, '#1f5159', M.leather, 0.04); o.sheet(-4.1, 0.3, 23, 7.0, 9.8, 0.05, 4, 0.15); for (let i = 0; i < 3; i++) o.sheet(4.2 + i * 0.08, 0.3 + i * 0.08, 22.8 - i * 0.05, 7.0, 9.8, 0.05 + i * 0.012, 3, 0.2 + i * 0.06);
      [['#e8a13a', 0], ['#f3e6cb', 0.12], ['#2b6168', -0.08], ['#f3e6cb', 0.05]].forEach(([c, a], i) => { o.box(-17.2, i * 1.05, 23, 7.6, 0.95, 10, 0.2 + a, c, M.leather, 0.1 + i * 0.08); o.box(-17.2, i * 1.05 + 0.12, 23.12, 7.3, 0.7, 10.1, 0.2 + a, '#fbf5e8', M.paper, 0.1 + i * 0.08); });
      o.solid('cyl', 14.6, 0.5, 21, [2.6, 1.0, 2.6], null, '#17393f', M.metal, 0.3); o.solid('cyl', 14.6, 1.8, 21, [0.9, 2.0, 0.9], null, '#a5623a', M.wood, 0.34); o.solid('ball', 14.6, 3.1, 21, [1.7, 1.7, 1.7], null, '#a5623a', M.wood, 0.36); o.box(19.4, 0, 21.6, 4.6, 0.7, 3.4, 0.2, '#24363b', M.metal, 0.3); o.box(19.4, 0.7, 21.6, 3.8, 0.1, 2.6, 0.2, '#8c2f1c', M.leather, 0.32); pen(o, 11.4, 26.6, 1.2);
    });
    /* 1: partners. Two sets of drawings laid over each other, two cups */
    lay(1, (o) => {
      o.sheet(-6.6, 0, 21.4, 19, 13, 0.10, 0, 0.05); o.sheet(7.8, 0.10, 22.4, 17, 12, -0.13, 1, 0.2);
      o.box(-15.2, 0.1, 16.4, 1.5, 1.5, 1.5, 0.4, '#e8a13a', M.metal, 0.35); o.box(-14.6, 0.1, 26.8, 1.5, 1.5, 1.5, 0.1, '#2b6168', M.metal, 0.38); o.box(15.2, 0.2, 17.6, 1.5, 1.5, 1.5, 0.2, '#2b6168', M.metal, 0.4); o.box(15.8, 0.2, 27.0, 1.5, 1.5, 1.5, 0.5, '#e8a13a', M.metal, 0.42);
      o.box(0.6, 0.18, 27.8, 12.4, 0.36, 1.15, 0.06, '#f3e6cb', 0, 0.45); cup(o, -22, 21.5); cup(o, 22.4, 20.4); pen(o, 3.6, 24.2, -0.5); pen(o, -3.0, 25.4, 0.7, '#a5623a');
    });
    /* 2: investors and lenders. A ledger, and the same payment year after year */
    lay(2, (o) => {
      o.box(-4.6, 0, 23, 9.2, 0.7, 12, 0.03, '#a5623a', M.leather); o.box(4.7, 0, 22.8, 9.2, 0.7, 12, 0.03, '#a5623a', M.leather, 0.04); o.sheet(-4.55, 0.72, 23, 8.6, 11.3, 0.03, 2, 0.15); o.sheet(4.65, 0.72, 22.8, 8.6, 11.3, 0.03, 5, 0.18);
      for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) o.solid('cyl', 13.2 + i * 2.15 - (i > 3 ? 0 : 0), 0.16 + j * 0.32, 19.4 + (q() - 0.5) * 0.14, [1.8, 0.29, 1.8], null, '#e8a13a', M.metal, 0.3 + i * 0.07 + j * 0.03);
      o.box(-16.4, 0, 22.4, 5.0, 0.7, 7.6, 0.18, '#17393f', M.metal, 0.2); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const u = -16.4 + (a - 1.5) * 1.05, v = 23.4 + (b - 1.5) * 1.1, c = Math.cos(0.18), s = Math.sin(0.18); o.box(-16.4 + (u + 16.4) * c + (v - 22.4) * s, 0.7, 22.4 - (u + 16.4) * s + (v - 22.4) * c, 0.8, 0.24, 0.8, 0.18, b === 3 && a === 3 ? '#e8a13a' : '#f3e6cb', 0, 0.3 + a * 0.02 + b * 0.02); } o.box(-15.92, 0.7, 19.66, 4.0, 0.12, 1.5, 0.18, '#9fc0b4', M.glass, 0.3); pen(o, 11.6, 25.6, 1.0, '#a5623a'); cup(o, -24, 20);
    });
    /* 3: engineers. A helmet, rolled drawings, a level, a tape */
    lay(3, (o) => {
      o.solid('ball', 11.6, 0.5, 21.6, [7.0, 7.4, 8.4], null, '#e8a13a', M.glass, 0.1); o.solid('cyl', 11.6, 0.42, 22.2, [8.0, 0.34, 9.8], null, '#e8a13a', M.glass, 0.1); o.solid('ball', 11.6, 0.5, 21.6, [1.7, 8.0, 8.9], null, '#dd8f28', M.glass, 0.12); o.solid('ball', 11.6, 0.5, 21.6, [4.6, 7.7, 8.65], null, '#e29a33', M.glass, 0.12);
      o.sheet(-5.4, 0, 22.4, 18.5, 12.6, 0.07, 6, 0.05); [[0, 0], [1.15, 0.05], [0.55, 0]].forEach(([d], i) => { const h = i === 2 ? 1.75 : 0.72, v = 14.6 + d; o.bar([-14, h, v + 0.7], [4.4, h, v - 0.4], 1.35, ['#fbf3e0', '#f0e2c5', '#fbf3e0'][i], M.paper, 0.25 + i * 0.08); o.bar([-6.2, h, v + 0.26], [-5.0, h, v + 0.18], 1.46, '#e8a13a', 0, 0.27 + i * 0.08); });
      o.box(-6.4, 0.1, 28.2, 13.2, 1.25, 1.3, -0.05, '#e8a13a', M.metal, 0.35); o.box(-6.4, 0.45, 28.22, 2.2, 0.62, 1.36, -0.05, '#bfe0c9', M.glass, 0.36); o.solid('cyl', 20.4, 0.8, 23.4, [3.4, 1.5, 3.4], null, '#17393f', M.metal, 0.3); o.solid('cyl', 20.4, 1.58, 23.4, [2.2, 0.1, 2.2], null, '#e8a13a', M.metal, 0.32); o.box(17.6, 0.1, 24.6, 4.2, 0.10, 0.7, 0.2, '#f3e6cb', 0, 0.34); pen(o, 4.6, 26.4, 0.9, '#a5623a'); cup(o, -22, 21);
    });
    // the lamp comes last of its kinds, so that a narrow screen, where it would hang behind the headline, can leave it out
    k.put('rod', [0, 52, 0], [0.24, 42, 0.24], null, '#0d2429', M.metal, 0, 0.01, 0, -99); k.put('cone', [0, 33.4, 0], [17, 8.6, 17], null, '#17393f', M.metal, 0, 0.01, 0, -99); k.put('cyl', [0, 29.0, 0], [16.6, 0.22, 16.6], null, '#ffc27a', M.lamp, 0, 0.01, 0, -99); k.loose = { rod: 1, cone: 1, cyl: 1 };
  };
  k.view = { yaw: 0.22, pitch: 0.50, dist: 150, at: [0, 0, 0], fov: 0.46, focus: 128, deep: 40 };
  return k;
}

/** What is on the papers: drawn once, eight pictures to the sheet. Nothing on them can be read as a figure or a claim. */
export function papers() {
  const c = document.createElement('canvas'), S = 512; c.width = S * 4; c.height = S * 2; const x = c.getContext('2d'), ink = '#1d4a52', am = '#d9861f', q = rng(77);
  const cell = (i, paper, f) => { x.save(); x.translate((i % 4) * S, Math.floor(i / 4) * S); x.beginPath(); x.rect(0, 0, S, S); x.clip(); x.fillStyle = paper; x.fillRect(0, 0, S, S); x.strokeStyle = x.fillStyle = ink; x.lineWidth = 2; f(); x.restore(); };
  const L = (...p) => { x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); }, frame = () => { x.lineWidth = 2.5; x.strokeRect(18, 22, S - 36, S - 44); x.lineWidth = 1.5; x.strokeRect(S - 150, S - 92, 132, 70); L([S - 150, S - 62], [S - 18, S - 62]); L([S - 84, S - 92], [S - 84, S - 22]); };
  const words = (a, b, w, n, h = 17, last = 0.6) => { for (let i = 0; i < n; i++) { let u = a; const end = a + w * (i === n - 1 ? last : 1); while (u < end - 8) { const l = Math.min(end - u, 14 + q() * 44); x.globalAlpha = 0.55; x.fillRect(u, b + i * h, l, 5); u += l + 7; } } x.globalAlpha = 1; };
  cell(0, '#fbf3e0', () => { frame(); const y = 250; x.lineWidth = 4; L([30, y], [482, y]); L([30, y + 9], [482, y + 9]); x.lineWidth = 1.5; for (const p of [128, 256, 384]) { x.lineWidth = 3; L([p - 9, y + 130], [p - 5, y + 9]); L([p + 9, y + 130], [p + 5, y + 9]); L([p - 6, y], [p, y - 74]); L([p + 6, y], [p, y - 74]); L([p, y - 74], [p, y - 128]); x.lineWidth = 1.1; for (let j = 1; j <= 9; j++) for (const e of [-1, 1]) L([p + e * (6 + j * 6.2), y], [p, y - 74 - j * 5.6]); } x.lineWidth = 2; x.beginPath(); x.moveTo(20, y + 10); x.bezierCurveTo(90, y + 40, 110, y + 140, 200, y + 150); x.bezierCurveTo(300, y + 156, 360, y + 150, 420, y + 60); x.lineTo(492, y + 14); x.stroke(); x.lineWidth = 1; for (const u of [30, 128, 256, 384, 482]) L([u, y + 178], [u, y + 196]); L([30, y + 187], [482, y + 187]); x.strokeStyle = am; x.lineWidth = 3; L([30, y - 5], [482, y - 5]); });
  cell(1, '#f6ead0', () => { frame(); x.lineWidth = 1.2; x.globalAlpha = 0.7; for (let r = 0; r < 12; r++) { x.beginPath(); for (let a = 0; a <= 64; a++) { const t = a / 64 * TAU, d = 26 + r * 21 + 26 * noise(Math.cos(t) * 1.6 + 4 + r * 0.12, Math.sin(t) * 1.6 + 6); const X = 210 + Math.cos(t) * d * 1.25, Y = 220 + Math.sin(t) * d * 0.86; a ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.stroke(); } x.globalAlpha = 1; x.strokeStyle = am; x.lineWidth = 9; x.beginPath(); x.moveTo(18, 350); x.bezierCurveTo(150, 330, 190, 170, 300, 180); x.bezierCurveTo(390, 190, 410, 110, 494, 90); x.stroke(); x.strokeStyle = '#fbf3e0'; x.lineWidth = 1.6; x.setLineDash([9, 7]); x.stroke(); x.setLineDash([]); });
  const rows = (n, f) => { for (let i = 0; i <= n; i++) { const y = 78 + i * (400 / n); x.lineWidth = i ? 1 : 2; x.globalAlpha = i ? 0.45 : 1; L([28, y], [S - 28, y]); x.globalAlpha = 1; if (i < n) f(i, y + 400 / n * 0.42); } };
  cell(2, '#fbf3e0', () => { x.fillRect(28, 34, 150, 10); rows(15, (i, y) => { x.globalAlpha = 0.6; x.fillRect(34, y, 60 + q() * 70, 5); for (const u of [230, 320, 410]) x.fillRect(u + 14, y, 30 + q() * 22, 5); x.globalAlpha = 1; }); x.lineWidth = 1.4; for (const u of [214, 306, 398]) L([u, 78], [u, 478]); });
  cell(3, '#fffaf0', () => { x.fillStyle = am; x.fillRect(40, 44, 74, 9); x.fillStyle = ink; x.fillRect(40, 70, 250, 14); x.fillRect(40, 94, 180, 14); words(40, 140, 430, 6); words(40, 262, 430, 5); words(40, 366, 260, 3); x.strokeStyle = am; x.lineWidth = 5; x.beginPath(); x.arc(400, 412, 46, 0, TAU); x.stroke(); x.lineWidth = 2; x.beginPath(); x.arc(400, 412, 34, 0, TAU); x.stroke(); });
  cell(4, '#fbf3e0', () => { x.lineWidth = 6; x.strokeRect(26, 26, S - 52, S - 52); x.lineWidth = 1.5; x.strokeRect(38, 38, S - 76, S - 76); x.fillRect(136, 92, 240, 16); x.fillRect(176, 122, 160, 9); words(96, 180, 320, 5, 20, 0.8); x.lineWidth = 2; L([84, 420], [214, 420]); L([298, 420], [428, 420]); x.beginPath(); x.moveTo(94, 408); x.bezierCurveTo(120, 370, 130, 430, 154, 396); x.bezierCurveTo(170, 376, 180, 420, 204, 400); x.stroke(); x.fillStyle = am; x.beginPath(); x.arc(256, 344, 30, 0, TAU); x.fill(); x.fillRect(240, 366, 13, 46); x.fillRect(259, 366, 13, 46); });
  cell(5, '#fbf3e0', () => { x.fillRect(28, 34, 120, 10); x.lineWidth = 2; L([44, 430], [474, 430]); L([44, 90], [44, 430]); for (let i = 0; i < 12; i++) { const u = 62 + i * 34, up = i < 3; x.fillStyle = up ? ink : am; x.globalAlpha = up ? 0.85 : 1; const h = up ? [130, 210, 250][i] : 118; x.fillRect(u, 430 - h, 21, h); } x.globalAlpha = 0.5; x.fillStyle = ink; for (let i = 1; i < 5; i++) L([44, 430 - i * 76], [474, 430 - i * 76]); x.globalAlpha = 1; });
  cell(6, '#f6ead0', () => { frame(); const y = 210; x.lineWidth = 2.5; L([40, y + 60], [120, y], [390, y], [472, y + 60]); [[0, 20, '#caa36a'], [20, 18, '#b58a62'], [38, 14, '#5f6f70'], [52, 9, '#2c4247']].forEach(([a, h, c]) => { x.fillStyle = c; x.fillRect(120 + (52 - a) * -0.2, y - a - h, 270 + (52 - a) * 0.4, h); }); x.strokeStyle = ink; x.lineWidth = 1.2; for (const u of [120, 210, 300, 390]) L([u, y - 74], [u, y - 104]); L([120, y - 90], [390, y - 90]); for (let i = 0; i < 4; i++) { L([410, y - 6 - i * 16], [446, y - 40 - i * 18]); x.fillStyle = ink; x.globalAlpha = 0.6; x.fillRect(450, y - 43 - i * 18, 34, 4); x.globalAlpha = 1; } words(40, 330, 260, 5); });
  cell(7, '#fbf3e0', () => { words(40, 60, 430, 20); });
  return c;
}
