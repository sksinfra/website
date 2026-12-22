/* The page: one long pinned scene (land and pane), then models, map, contract models, table, contact and the evening road. */
import { World } from '../real/world.js';
import { DAY, moment } from '../real/tour.js';
import { Maquette } from './maquette.js';
import * as kits from './models.js';
import { table, papers } from './table.js';
import { India, plate } from './map.js';
import { Stream } from './stream.js';
import { Flat } from './flat.js';

const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)], Q = new URLSearchParams(location.search), manual = Q.has('manual');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, soft = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); }, ramp = (a, b, x) => soft((x - a) / (b - a)), line = (a, b, x) => clamp((x - a) / (b - a));
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, squat = () => innerHeight <= 520 && innerWidth > innerHeight * 1.2, narrow = () => innerWidth <= 900 && !squat(); let rem = 16, vw = innerWidth, vh = innerHeight;

/* ------------------------------------------------------------------ the land: where the camera stands along the scroll, in screens */
const T = { cover: [0.16, 0.98], words: [0.78, 1.72], lines: [1.12, 2.0], open: [2.02, 2.6], b0: 2.66, b1: 4.95, leave: 5.2, s0: 5.85, step: 0.8, hold: 0.46 }; T.len = T.s0 + T.step * 6 + T.hold;
const DAYS = [DAY[0], ...DAY.slice(9, 14), ...DAY.slice(1, 7), { ...DAY[7], az: 56 }, { ...DAY[8], az: 38 }];      // sunrise, the five lights of the bridge, seven sectors, evening
const full = (o) => ({ ...moment(o.clock), dy: 0, back: 0, clear: 0, sway: 7, ...o });
const V = { clock: 0, dx: 0, dy: -0.27, s: 760, r: -640, u: 10, ls: 800, lr: 0, lu: 8, fov: 37, mt: -60, md: 0.002, sa: 300, sh: 760, fo: 560, sway: 16 }, V2 = { ...V, s: 930, r: -560, u: 26, ls: 770, lu: 10, fov: 40, back: 260 };
const HERO = [full({ clock: 0, dx: 0.24, dy: -0.61, s: 120, r: 128, u: 84, ls: 640, lr: -40, lu: 8, fov: 25.9, h: 0 }), full({ clock: 0, dx: 0.22, dy: -0.61, s: 178, r: 116, u: 72, ls: 660, lr: -36, lu: 12, fov: 25.4, h: 0 })];
const BRIDGE = [full({ ...V, h: 1 }), full({ ...V2, h: 5 })], WORD = full({ ...V, h: 1, dy: -0.47 });
const SECTOR = [
  { clock: 1, s: 1405, r: -118, u: 62, ls: 2000, lr: 20, lu: 26, fov: 34, h: 6 }, { clock: 2, s: 2010, r: -84, u: 44, ls: 2420, lr: 70, lu: 20, fov: 34, h: 7 },
  { clock: 2.72, s: 2630, r: 116, u: 26, ls: 2850, lr: -10, lu: 6, fov: 34, dy: -0.09, mt: -40, md: 0.002, h: 8 }, { clock: 4, s: 3300, r: -66, u: 3.2, ls: 3430, lr: -52, lu: 7, fov: 38, fo: 60, h: 9, sway: 1.2 },
  { clock: 5, s: 3735, r: 44, u: 36, ls: 3960, lr: 150, lu: 12, fov: 36, dy: -0.13, h: 10 }, { clock: 6, s: 4338, r: -258, u: 60, ls: 4590, lr: 30, lu: 42, fov: 34, fo: 190, h: 11 }, { clock: 7, s: 4800, r: -70, u: 52, ls: 5240, lr: 20, lu: 16, fov: 34, dy: -0.12, h: 12 },
].map((o) => full({ dx: 0, ...o })), EVENING = full({ clock: 8, dx: 0, dy: -0.10, s: 5560, r: -60, u: 40, ls: 6000, lr: 0, lu: 12, fov: 34, h: 13 });
/* what each line of the scope looks like out there: the point to look at, and where to stand (or how much nearer to go) */
export const LOOK = [
  [[[1420, 0, 4], [1165, 10, 42]], [[1560, 0, 1], 0.52], [[1700, 0, 7], [1560, -54, 24]]],
  [[[2230, 0, 1], 0.45], [[2330, 120, 6], 0.45], [[2560, 0, 3], 0.70]],
  [[[2900, 0, 4], [2640, 96, 30]], [[2690, 0, -8], 0.50], [[3008, 34, -10.5], [2979, 66, -4]]],
  [[[3368, -46, 6], [3344, -40, 2.6]], [[3352, -46, 2], [3331, -61, 1.4]], [[3420, -49.8, -2], [3306, -73, 13]]],
  [[[3925, 120, 12], 0.55], [[3890, 33, 0], [3806, 52, 8]], [[3995, 86, 0], [3900, 70, 26]]],
  [[[4406.7, -115, 44], [4330, -150, 36]], [[4406.7, -108, 48], [4376, -128, 47]], [[4495, 58, 36], [4300, -190, 60]]],
  [[[5215, 215, 0], [4990, 150, 56]], [[5150, 118, 0], [4990, 112, 18]], [[5190, 18, 6], [5075, 22, 9]]],
];
const LINE = [[0, -2.99], [0.30, -2.93], [0.46, -2.60], [0.62, -2.34], [0.76, -2.0], [1, -2.0]], at = (k, x) => { for (let i = 1; i < k.length; i++) if (x <= k[i][0]) return lerp(k[i - 1][1], k[i][1], line(k[i - 1][0], k[i][0], x)); return k[k.length - 1][1]; };
const blend = (a, b, t) => { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = lerp(a[k] ?? b[k], b[k] ?? a[k], t); return o; };

const stage = {
  x: 0, look: null, lookK: 0, since: 0, k: -1,
  state(x) {
    if (x < 1) return { cam: blend(HERO[0], HERO[1], soft(x)), H: this.paneHero, clock: 0 };
    if (x < T.leave) {
      const p = line(T.b0, T.b1, x), open = ramp(...T.open, x), turn = ramp(0.40, 0.80, p), cam = blend(blend(WORD, BRIDGE[0], open), BRIDGE[1], turn); cam.h = x < T.b0 ? 1 : at([[0, 1], [0.22, 1], [0.40, 2], [0.58, 2.7], [0.74, 4.7], [0.84, 5], [1, 5]], p); cam.back = turn > 0 ? 260 : 0;
      return { cam, H: this.paneRest * open, clock: 0, works: at(LINE, p), front: lerp(300, 1290, line(0.68, 0.76, p)), cloth: '#235058', draw: line(...T.lines, x), inkA: at([[0, 1], [0.3, 0.9], [0.46, 0.35], [1, 0.35]], p), curtain: 1 - open };
    }
    const q = (x - T.s0) / T.step, i = Math.floor(q); if (q < 0) { const t = ramp(T.leave, T.s0, x), cam = blend(BRIDGE[1], SECTOR[0], t); cam.u += 120 * Math.sin(Math.PI * t) ** 1.4; cam.lu += 20 * Math.sin(Math.PI * t); cam.clear = 34 * Math.sin(Math.PI * t); cam.back = 260 * (1 - t); return { cam, H: this.paneRest, clock: t, works: t < 0.6 ? -2.0 : undefined, front: lerp(1290, moment(1).f, t) }; }
    const n = Math.min(6, i), f = (q - n) * T.step, t = n < 6 ? ramp(T.hold, T.step, f) : 0, a = SECTOR[n], b = SECTOR[Math.min(6, n + 1)], cam = blend(a, b, t), up = Math.sin(Math.PI * t); cam.s += (clamp(f / T.hold) - 0.5) * 9 * (1 - t) * (n === 3 ? 0.15 : 1); cam.u += up * up * 34; cam.lu += up * 6; cam.clear = up * 30; return { cam, H: this.paneRest, clock: lerp(a.clock, b.clock, t) };
  },
  /** Which words stand in the sky and what the pane says. */
  words(x) {
    const cover = ramp(...T.cover, x), back = ramp(T.open[0] + 0.12, T.open[1] - 0.04, x), p = line(T.b0, T.b1, x), say = x < 1 ? 'hero' : x < T.open[1] - 0.16 ? 'statement' : x < (T.leave + T.s0) / 2 ? 'p' + Math.min(2, Math.floor(p * 3)) : 's' + clamp(Math.floor((x - T.s0 + (T.step - T.hold) / 2) / T.step), 0, 6);
    const q = (x - T.s0) / T.step, n = clamp(Math.floor(q), 0, 6), f = (q - n) * T.step, aloft = x > T.leave + 0.03 && x < T.s0 - 0.06 ? 1 : q >= 0 && n < 6 && f > T.hold + 0.02 && f < T.step - 0.05 ? 1 : 0, t = x > T.leave && x < T.s0 ? ramp(T.leave, T.s0, x) : q >= 0 && n < 6 ? ramp(T.hold, T.step, f) : 0, air = Math.min(ramp(0, 0.09, t), 1 - ramp(0.86, 0.96, t)), late = x > T.leave + 0.12 && x < T.s0 ? 'ink' : n === 5 && f > T.hold && f < T.step - 0.07 ? 'ink' : null;
    return { cover, back, p, say, sky: aloft ? '' : say, air, late, cut: x < T.cover[0] + 0.2 ? 'hero' : x < T.open[1] - 0.2 ? '' : say[0] === 's' && say !== 'statement' ? 'sectors' : say[0] === 'p' ? 'company' : '' };
  },
};

/* ------------------------------------------------------------------ parts of the page */
const el = { bar: $('.bar'), stage: $('.stage'), land: $('.land'), pane: $('.stage .pane'), statement: $('.statement'), words: $$('.statement h2 span'), track: $('.track'), shape: $('.shape'), table: $('.table'), india: $('.india'), clients: $('.clients'), carry: $('.carry'), end: $('.end') };
const says = Object.fromEntries($$('.say').map((n) => [n.dataset.ch, n])), cuts = $$('.stage .cut'), rows = $$('.stage .row'), goes = $$('.stage .index button');
let world, maq, india, stream, time = 0, last = 0, tone = 'ink', px = 0, py = 0, qx = 0, qy = 0; const set = (n, k, v) => { if (n['_' + k] !== v) { n['_' + k] = v; n.style.setProperty(k, v); } }, on = (n, c, v) => { if (n['_c' + c] !== v) { n['_c' + c] = v; n.classList.toggle(c, v); } };

function measure() {
  vw = document.documentElement.clientWidth; vh = innerHeight; rem = parseFloat(getComputedStyle(document.documentElement).fontSize); el.stage.style.setProperty('--len', T.len); $('#company').style.setProperty('--at', 1.74); $('#sectors').style.setProperty('--at', T.s0 + 0.2);
  const tall = (n) => { const o = n.style.cssText; n.style.height = 'auto'; const h = n.scrollHeight; n.style.cssText = o; return h; }; stage.paneHero = narrow() ? tall($('.cut--hero')) : (squat() ? 8.2 : 11.1) * rem; stage.paneRest = (narrow() ? 17.6 : squat() ? 10.9 : 14.75) * rem; document.documentElement.style.setProperty('--pane0', stage.paneHero + 'px'); el.end.style.setProperty('--end', $('.pane--end').offsetHeight + 'px');
  { const h = $('.table__say h2').getBoundingClientRect(); seat.head = h.bottom - $('.table__say').getBoundingClientRect().top; }                 // where the headline over the table ends
  world?.resize(); maq?.resize(); if (india) { india.room = narrow() || squat() ? { x: 0.02, y: 0.02, w: 0.96, h: 0.96 } : { x: 0.385, y: 0.015, w: 0.60, h: 0.965 }; india.resize(); } if (stream) { stream.margin = narrow() ? 20 : (squat() ? 1.6 : 3.75) * rem; stream.resize(); }
  spots = $$('[data-tone]').filter((n) => n.matches('section,footer')).map((n) => ({ n, top: n.offsetTop, h: n.offsetHeight, free: (n.querySelector('h2,.end__line')?.getBoundingClientRect().top ?? 1e4) - n.getBoundingClientRect().top - el.bar.offsetHeight - 6 }));      // free: how far the section can scroll before its first line gets under the bar
}
let spots = [];

/** Marks one entry of a row of tabs; on a phone, where the row is wider than the screen, it slides into view. */
function mark(n, it) { if (it && !n['_cis-on'] && narrow()) { const box = n.parentNode; box.scrollTo({ left: n.offsetLeft - (box.clientWidth - n.offsetWidth) / 2, behavior: calm || manual ? 'auto' : 'smooth' }); } on(n, 'is-on', it); }
function words(x) {
  const w = stage.words(x), H = lerp(stage.paneRest, stage.paneHero, x < 1.5 ? 1 : 0), tall = x < 1.5 ? lerp(stage.paneHero, vh, w.cover) : H; set(el.pane, '--h', tall.toFixed(1) + 'px'); el.pane.style.transform = x >= 1.5 && w.back < 1 ? `translateY(${((1 - w.back) * 101).toFixed(2)}%)` : ''; const fade = x < 1 ? 1 : x < 1.5 ? 1 - ramp(1.0, 1.18, x) : 1; el.pane.style.backgroundColor = fade < 1 ? `rgba(23,57,63,${Math.min(fade, 0.998).toFixed(3)})` : '';
  set(el.stage, '--air', w.air.toFixed(3));                         // a title is gone before the camera leaves the ground
  for (const k in says) on(says[k], 'is-on', k === w.sky); cuts.forEach((c) => on(c, 'is-on', c.dataset.cut === w.cut)); rows.forEach((r) => on(r, 'is-on', r.dataset.row === w.say)); goes.forEach((g) => mark(g.parentNode, g.dataset.go === w.say));
  const lit = Math.round(line(...T.words, x) * (el.words.length + 1)); el.words.forEach((n, i) => on(n, 'is-lit', i < lit)); const seen = x > 0.6 && x < T.open[1]; el.statement.style.visibility = seen ? 'visible' : ''; if (seen) { const out = ramp(T.open[0] - 0.04, T.open[0] + 0.34, x); el.statement.style.opacity = 1 - out; el.statement.style.transform = `translateY(${((1 - ramp(0.55, 1.0, x)) * 34 - out * 16).toFixed(2)}svh)`; set(el.statement, '--two', ramp(1.45, 1.75, x).toFixed(3)); }
  set(el.track, '--p', w.p.toFixed(4)); if (w.p > 0.02) on(el.track, 'is-moved', true); el.track.setAttribute('aria-valuenow', Math.round(w.p * 100));
  return w.late ?? (w.say === 'hero' || /^(p1|s[0-5])$/.test(w.say) ? 'ink' : 'cream');
}

/* the land */
function land(x, dt) {
  const s = stage.state(x), cam = { ...s.cam, raw: 1 }, h = vh, H = s.H, k = h / (h - H), a = vw / (h - H), slim = a < 1.5 ? Math.min(1.7, (1.5 / a) ** 0.62) : 1; if (slim > 1) cam.dx = 0; cam.fov = 2 * Math.atan(Math.tan(cam.fov * Math.PI / 360) * k * slim) * 180 / Math.PI; cam.dy = H / h + cam.dy / k;
  const want = stage.look && !calm ? 1 : 0; stage.lookK = lerp(stage.lookK, want, 1 - Math.exp(-dt * 3.2)); if (stage.look) stage.aim = stage.look; world.look = stage.aim && stage.lookK > 0.002 ? { to: stage.aim[0], ...(Array.isArray(stage.aim[1]) ? { from: stage.aim[1] } : { near: stage.aim[1] }), k: soft(stage.lookK) } : null;
  const c = s.clock, i = Math.round((x - T.s0 - T.hold / 2) / T.step); if (i !== stage.k) { stage.k = i; stage.since = time; } let train; if (i === 3 || (c > 3.3 && c < 4.7)) { const u = (time - stage.since) % 24, e = clamp(u / 5); train = u < 5 ? 3346 + 300 * (1 - e) ** 2.2 : u < 12 ? 3346 - (u - 5) * 1.5 : 3335.5 - (u - 12) * 1.5 - (u - 12) ** 2 * 4.2; if (train < 2960) train = undefined; }
  const drift = calm ? 0 : 1; world.frame({ clock: c, works: s.works, front: s.front, train, draw: s.draw ?? 0, inkA: s.inkA ?? 1, curtain: s.curtain ?? 0, cloth: s.cloth, time, px: (qx * 0.7 + Math.sin(time * 0.21) * 0.35) * drift, py: (qy * 0.6 + Math.sin(time * 0.17 + 1) * 0.25) * drift, tweak: cam });
}
function evening() { const v = $('.end__view'), h = v.clientHeight, a = vw / h; world.look = null; world.frame({ clock: 8, time, px: Math.sin(time * 0.2) * 0.4, py: 0, tweak: { ...EVENING, raw: 1, fov: 2 * Math.atan(Math.tan(EVENING.fov * Math.PI / 360) * (a < 1.5 ? Math.min(1.6, (1.5 / a) ** 0.6) : 1)) * 180 / Math.PI } }); }

/* the models */
const shape = { i: 0, name: kits.ORDER[0], clock: 0, yaw: 0, tilt: 0, spin: 0, idle: 0, drag: null, noted: null, pins: [] };
/** The labels that point at what each model shows: they follow it as it turns, and keep out of each other's way. */
function pins(m, ready) {
  const box = $('.shape__pins'); if (shape.noted !== shape.name) { shape.noted = shape.name; box.replaceChildren(...(m.kit.notes ?? []).map(([t]) => { const n = document.createElement('p'), s = document.createElement('span'); s.textContent = t; n.append(s); return n; })); shape.pins = (m.kit.notes ?? []).map(([, f, side], i) => ({ n: box.children[i], at: f(), w: box.children[i].firstChild.offsetWidth, side })); }
  const put = [], right = $('.shape__view').clientWidth - 12, slim = narrow(); const few = slim && vh <= 760 ? 2 : 9; shape.pins.slice(few).forEach((p) => on(p.n, 'is-on', false)); for (const p of shape.pins.slice(0, few).map((p) => { const [x, y] = maq.spot(p.at); return { ...p, x, y }; }).sort((a, b) => (b.side ? 1 : 0) - (a.side ? 1 : 0) || b.y - a.y)) {
    let up = slim ? 26 : 62, half = p.w / 2, lean = clamp(p.x, half + 12, right - half) - p.x; const side = slim ? 0 : p.side; on(p.n, 'is-side', side);
    if (side) { lean = 24 + half; if (p.x + lean + half > right) lean = -lean; up = -16; on(p.n, 'is-left', lean < 0); } else for (const q of put) if (Math.abs(p.x + lean - q.x) < half + q.w / 2 + 12 && Math.abs(p.y - up - q.top) < (slim ? 30 : 40)) up = p.y - q.top + (slim ? 31 : 42);
    put.push({ x: p.x + lean, w: p.w, top: p.y - up }); p.n.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; set(p.n, '--up', up.toFixed(1) + 'px'); set(p.n, '--lean', lean.toFixed(1) + 'px'); on(p.n, 'is-on', ready);
  }
}
function models(dt) {
  const r = el.shape.getBoundingClientRect(), q = clamp(-r.top / (r.height - vh)), n = kits.ORDER.length, i = Math.min(n - 1, Math.floor(q * n)); $$('.works li').forEach((l, k) => { on(l, 'is-on', k === i); set(l, '--run', k === i ? clamp(q * n - i).toFixed(3) : 0); l.firstChild.setAttribute('aria-expanded', k === i); }); if (!maq) { flat?.shape.show(kits.ORDER[i]); return; }
  const want = kits.ORDER[i], m = maq.models.get(shape.name); if (!m) return; const end = m.clockEnd + 1.2; if (want !== shape.name) { shape.clock = Math.min(shape.clock, end) - dt * end / 0.62; if (shape.clock <= 0 || calm) { if (maq.models.get(want)) { shape.name = want; shape.clock = calm ? 99 : 0; shape.yaw *= 0.2; } } } else shape.clock += dt * 1.15;
  if (!shape.drag) { shape.yaw += shape.spin * dt; shape.spin *= Math.exp(-dt * 2.4); if (!calm) shape.yaw += dt * 0.045 * Math.min(1, shape.idle); shape.idle += dt; shape.tilt = lerp(shape.tilt, 0, 1 - Math.exp(-dt * 0.8)); }
  const v = maq.models.get(shape.name).kit.view, slim = narrow(), w = slim ? vw / $('.shape__view').clientHeight : vw / vh; maq.frame({ name: shape.name, clock: Math.max(0, shape.clock), time, cam: { ...v, yaw: v.yaw + shape.yaw + qx * 0.05, pitch: clamp(v.pitch + shape.tilt - qy * 0.02, 0.14, 1.25), dist: v.dist * (slim ? 0.95 * Math.max(1, 1.42 / w) : Math.max(1, 1.62 / w) * (vw < 1200 && !squat() ? 1.24 : 1.13)), shift: slim ? [0, 0.05] : [0.352, -0.005] } }); pins(maq.models.get(shape.name), shape.clock > maq.models.get(shape.name).clockEnd * 0.62 && want === shape.name);
}
/* the authorities: their plates come up out of the ground, and rise further where the pointer is, like keys under a hand. On touch screens the middle of the screen does it. */
const keys = $$('.plate').map((n) => ({ n, up: 0, out: 0 })), touch = matchMedia('(hover:none)').matches;
function plates(dt) {
  const x = (qx + 1) / 2 * vw, y = (qy + 1) / 2 * vh; for (const k of keys) { const r = k.n.getBoundingClientRect(), cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2, d = touch ? Math.abs(cy - vh * 0.46) / (vh * 0.30) : Math.hypot((cx - x) / (vw * 0.30), (cy - y) / (vh * 0.42)), want = calm ? 0 : clamp(1 - d) ** 2 * (3 - 2 * clamp(1 - d));
    k.up = lerp(k.up, want, 1 - Math.exp(-dt * 7)); k.out = lerp(k.out, r.top < vh * 0.94 - r.left / vw * vh * 0.10 ? 1 : 0, calm ? 1 : 1 - Math.exp(-dt * 5)); set(k.n, '--up', k.up.toFixed(3)); set(k.n, '--out', k.out.toFixed(3)); }
}
/* the table */
const seat = { yaw: 0.22, dist: 150, at: 0, i: -1, turn: 0, drag: null };
function seats(dt) {
  const r = el.table.getBoundingClientRect(), q = clamp(-r.top / (r.height - vh)), i = q < 0.10 ? -1 : Math.min(3, Math.floor((q - 0.10) / 0.225)), k = Math.max(0, i); $$('[data-seat]').forEach((b, j) => mark(b.parentNode, j === i)); $$('[data-door]').forEach((d, j) => on(d, 'is-on', j === k)); if (!maq) { flat?.table.show(i < 0 ? 'table' : 'seat' + i); set($('.table__say'), '--seat', i < 0 ? 0 : 1); } if (!maq?.models.get('table')) return;
  const e = calm ? 1 : 1 - Math.exp(-dt * 2.6), to = 0.20 + k * Math.PI / 2; seat.yaw = lerp(seat.yaw, i < 0 ? 0.22 : to, e); seat.dist = lerp(seat.dist, i < 0 ? 150 : 92, e); seat.at = lerp(seat.at, i < 0 ? 0 : 1, e); if (!seat.drag) seat.turn = lerp(seat.turn, 0, 1 - Math.exp(-dt * 1.6)); seat.clock = (seat.clock ?? 0) + dt; const a = seat.yaw - 0.20, slim = narrow(), v = $('.table__view'), w = vw / v.clientHeight;
  maq.frame({ name: 'table', clock: calm ? 99 : seat.clock, time, cam: { bare: slim, yaw: seat.yaw + seat.turn + qx * 0.03, pitch: 0.52, dist: seat.dist * (slim ? Math.max(1, 1.5 / w) * lerp(0.92, 1.12, seat.at) : 1), at: [Math.sin(a) * 12 * seat.at, 0.5, Math.cos(a) * 12 * seat.at], fov: 0.46, shift: slim ? [0, -lerp(0.16, Math.max(0.30, (seat.head + 8 + vw * 0.32) / (v.clientHeight / 2) - 1), seat.at)] : [lerp(0.37, 0.42, seat.at), -0.06] } }); set($('.table__say'), '--seat', seat.at.toFixed(3));
}

/* ------------------------------------------------------------------ one clock for everything */
const near = (n, m = 0) => { const r = n.getBoundingClientRect(); return r.bottom > -m && r.top < vh + m; };
function put(canvas, slot) { if (canvas.parentNode !== slot) { slot.appendChild(canvas); return true; } }
function tick(dt) {
  time += dt; qx = lerp(qx, px, 1 - Math.exp(-dt * 3)); qy = lerp(qy, py, 1 - Math.exp(-dt * 3)); const y = scrollY, want = clamp(y / vh, 0, T.len); stage.x = calm || manual ? want : Math.abs(want - stage.x) > 3 ? want : lerp(stage.x, want, 1 - Math.exp(-dt * 9));
  const line = y + Math.min(40, vh * 0.05), here = spots.filter((s) => line >= s.top).pop(); let t = here?.n.dataset.tone ?? 'ink'; const open = !$('#menu').hidden; const inStage = near(el.stage); if (inStage) { const w = words(stage.x); if (here?.n === el.stage || !here) t = w; }
  if (open) t = 'cream'; if (t !== tone) { tone = t; el.bar.dataset.tone = t; } bar(y, here?.n);
  if (flat && !world) { if (inStage) flat.land.show(stage.words(stage.x).say); else if (near($('.end__view'))) flat.end.show('evening'); }
  if (world) { const end = near($('.end__view')); if (inStage) { if (put(el.land, $('.stage__land'))) world.resize(); land(stage.x, dt); } else if (end) { if (put(el.land, $('.end__view'))) world.resize(); evening(); } }
  const a = near(el.shape), b = near(el.table); if (a || b) { if (maq) { if (put(maq.canvas, $(a ? '.shape__view' : '.table__view'))) maq.resize(); } a ? models(dt) : seats(dt); }
  if (india && near(el.india)) { if (near(el.india, -vh * 0.35)) india.enter(time); india.frame(time); if (india.start === null) india.t = time; }
  if (near(el.clients, 80)) plates(dt);
  if (stream && near(el.carry)) { if (stream.show < 1 && near($('.carry__flow'), -vh * 0.12)) stream.show = calm ? 1 : Math.min(1, stream.show + dt / 1.9); stream.frame(time); }
}
let was = 0, up = 0; function bar(y, n) { const st = n === el.stage || !n, d = y - was; was = y; up = d > 0 ? 0 : d < 0 ? up - d : up; const pinned = n === el.shape || n === el.table; const left = st && y > el.stage.offsetHeight - vh + 30; on(el.bar, 'is-away', (!st || left) && $('#menu').hidden && (d > 0 || (el.bar._cis_away ?? el.bar['_cis-away'])) && up < 24); on(el.bar, 'is-solid', !st && !pinned && y > n.offsetTop + Math.min(90, spots.find((q) => q.n === n)?.free ?? 90) && $('#menu').hidden); if (n) set(el.bar, '--bar', { india: '#15393f', clients: '#efdfc3', end: '#0f2a30' }[n.classList[0]] ?? '#e3cfae'); $$('.bar nav a').forEach((l) => on(l, 'is-here', (n === el.stage ? (stage.x > T.leave + 0.3 ? '#sectors' : stage.x > 0.9 ? '#company' : '') : '#' + n?.id) === l.getAttribute('href'))); }

/* ------------------------------------------------------------------ what people can do */
function go(y, quick) { if (calm || quick) return scrollTo(0, y); const a = scrollY, d = y - a, t0 = performance.now(), D = clamp(500 + Math.abs(d) * 0.16, 600, 1900); (function f(t) { const k = clamp((t - t0) / D); scrollTo(0, a + d * (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2)); if (k < 1 && !go.stop) requestAnimationFrame(f); go.stop = false; })(t0); }
const place = (k) => (k[0] === 'p' ? T.b0 + (T.b1 - T.b0) * [0.14, 0.52, 0.95][+k[1]] : T.s0 + T.step * +k[1] + T.hold * 0.45) * vh;
function wire() {
  addEventListener('pointermove', (e) => { px = (e.clientX / vw) * 2 - 1; py = (e.clientY / vh) * 2 - 1; }, { passive: true }); addEventListener('resize', measure);
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-go]'); if (a) { e.preventDefault(); shut(); return go(place(a.dataset.go)); } const l = e.target.closest('a[href^="#"]'); if (!l) return; const id = l.getAttribute('href').slice(1); e.preventDefault(); shut(); if (id === 'top') return go(0); const n = document.getElementById(id); if (n) go(n.getBoundingClientRect().top + scrollY);
  });
  $$('[data-look]').forEach((b) => { const [i, j] = b.dataset.look.split('-').map(Number), show = (v) => { stage.look = v ? LOOK[i][j] : null; $$('.scope button').forEach((x) => x.classList.toggle('is-on', v && x === b)); }; b.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && show(true)); b.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && show(false)); b.addEventListener('focus', () => b.matches(':focus-visible') && show(true)); b.addEventListener('blur', () => show(false)); b.addEventListener('click', () => show(!b.classList.contains('is-on') || !narrow())); });
  /* drag the bridge */
  { let grab = null; const to = (x) => { const m = (narrow() ? 1.25 : squat() ? 1.6 : 4) * rem, w = 2.8 * rem; scrollTo(0, (T.b0 + (T.b1 - T.b0) * clamp((x - m - w / 2) / (vw - 2 * m - w))) * vh); }; el.track.addEventListener('pointerdown', (e) => { grab = e.pointerId; el.track.setPointerCapture(grab); on(el.track, 'is-moved', true); to(e.clientX); e.preventDefault(); }); el.track.addEventListener('pointermove', (e) => { if (grab !== null) to(e.clientX); }); for (const n of ['pointerup', 'pointercancel']) el.track.addEventListener(n, () => { grab = null; }); el.track.addEventListener('keydown', (e) => { const d = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05, PageUp: 0.2, PageDown: -0.2 }[e.key]; if (d) { e.preventDefault(); scrollBy(0, d * (T.b1 - T.b0) * vh); } }); }
  /* turn the models and the table */
  for (const [n, s, k] of [[$('.shape__view'), shape, 'yaw'], [$('.table__view'), seat, 'turn']]) { n.addEventListener('pointerdown', (e) => { s.drag = { x: e.clientX, y: e.clientY, t: performance.now() }; n.setPointerCapture(e.pointerId); on($('.shape__hint'), 'is-done', true); }); n.addEventListener('pointermove', (e) => { if (!s.drag) return; const t = performance.now(), dx = e.clientX - s.drag.x, dy = e.clientY - s.drag.y; s[k] -= dx * 0.0058; if (s === shape) { s.tilt = clamp(s.tilt + dy * 0.003, -0.3, 0.6); s.spin = lerp(s.spin, -dx * 0.0058 / Math.max(0.008, (t - s.drag.t) / 1000), 0.4); s.idle = -2; } s.drag = { x: e.clientX, y: e.clientY, t }; }); for (const q of ['pointerup', 'pointercancel']) n.addEventListener(q, () => { s.drag = null; }); }
  const step = (sec, f) => go(sec.offsetTop + f * (sec.offsetHeight - vh)); $$('.works button').forEach((b, i) => b.addEventListener('click', () => step(el.shape, (i + 0.4) / 5))); $$('[data-seat]').forEach((b, i) => b.addEventListener('click', () => step(el.table, 0.10 + 0.225 * (i + 0.5))));
  /* india */
  const pick = $('.india__pick'), states = $$('.states button'), choose = (id) => { india.pick(id); shown(id); }, shown = (id) => { states.forEach((b) => b.setAttribute('aria-pressed', +b.dataset.state === id)); if (id) { const s = india.states[id - 1]; pick.children[0].textContent = s.name; pick.children[1].textContent = s.count + (s.count === 1 ? ' project' : ' projects'); } on(pick, 'is-on', !!id); };
  india = new India($('.india__map'), { reduce: calm, onPick: shown, onHover: (id) => states.forEach((b) => b.classList.toggle('is-hover', +b.dataset.state === id)) });
  states.forEach((b) => { const id = +b.dataset.state, u = $$('u', b); b.addEventListener('click', () => choose(india.picked === id ? 0 : id)); b.addEventListener('pointerenter', () => india.hover(id)); b.addEventListener('pointerleave', () => { india.hover(0); u.forEach((x) => x.classList.remove('is-hot')); }); b.addEventListener('focus', () => b.matches(':focus-visible') && india.hover(id)); b.addEventListener('blur', () => india.hover(0)); b.addEventListener('pointermove', (e) => { const r = u.map((x) => x.getBoundingClientRect()), j = r.findIndex((q) => e.clientX >= q.left - 2 && e.clientX <= q.right + 3); u.forEach((x, k) => x.classList.toggle('is-hot', k === j)); india.hover(id, j < 0 ? -1 : india.of[id - 1][j]); }); });
  pick.children[2].addEventListener('click', () => choose(0)); addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (india.picked) choose(0); shut(); } });
  /* the two offices on their state */
  { const { d, box: [a, b, c, f], at } = plate(1), s = $('.office__map'), mk = (t, o, p = s) => { const n = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in o) n.setAttribute(k, o[k]); p.appendChild(n); return n; }; s.setAttribute('viewBox', [a - 132, b - 30, c - a + 146, f - b + 62].join(' '));
    mk('path', { d, class: 'side', transform: 'translate(0 15)' }); mk('path', { d, class: 'top' }); for (const [name, dx, dy] of [['Agra', -96, 34], ['Noida', -84, 12]]) { const [x, y] = at[name], g = mk('g', { class: 'pin', 'data-pin': name }); mk('path', { d: `M${x} ${y}L${x + dx + 30} ${y + dy}H${x + dx}` }, g); mk('circle', { cx: x, cy: y, r: 7.5, class: 'ring' }, g); mk('circle', { cx: x, cy: y, r: 7.5 }, g); mk('circle', { cx: x, cy: y, r: 2.6, class: 'eye' }, g); mk('text', { x: x + dx - 7, y: y + dy + 6, 'text-anchor': 'end' }, g).textContent = name; }
    $$('[data-office]').forEach((n) => { const g = $(`[data-pin=${n.dataset.office}]`, s); n.addEventListener('pointerenter', () => g.classList.add('is-on')); n.addEventListener('pointerleave', () => g.classList.remove('is-on')); }); }
  /* contract models */
  stream = new Stream($('.carry__flow canvas'), { reduce: calm }); const tabs = $$('.carry__tabs button'), tab = (b) => { tabs.forEach((x) => { x.setAttribute('aria-selected', x === b); x.tabIndex = x === b ? 0 : -1; }); const id = b.dataset.model; stream.set(id); $$('.carry__panels>div').forEach((p) => { p.hidden = p.id !== 'panel-' + id; if (!p.hidden) { const w = p.dataset.who.split('|'); $$('.carry__life span').forEach((s, i) => { s.textContent = w[i]; }); if (!calm) p.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.2,.7,.1,1)' }); } }); };
  tabs.forEach((b, i) => { b.addEventListener('click', () => tab(b)); b.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = tabs[(i + d + 4) % 4]; n.focus(); tab(n); } }); });
  /* menu and form */
  $('.bar__menu').addEventListener('click', () => { const m = $('#menu'); m.hidden = !m.hidden; $('.bar__menu').setAttribute('aria-expanded', !m.hidden); $('.bar__menu').textContent = m.hidden ? 'Menu' : 'Close'; });
  $('form').addEventListener('submit', (e) => { e.preventDefault(); const f = e.target, s = $('[role=status]', f), bad = [...f.elements].find((x) => x.willValidate && !x.checkValidity()); if (bad) { s.textContent = bad.type === 'checkbox' ? 'Please tick the box so that we can reply to you.' : 'Please fill in ' + { name: 'your name', email: 'a valid email address', message: 'your message' }[bad.name] + '.'; return bad.focus(); } s.textContent = 'Your email app opens with the message filled in.'; location.href = 'mailto:info@sksinfraprojects.com?subject=' + encodeURIComponent('Website enquiry from ' + f.name.value) + '&body=' + encodeURIComponent(f.message.value + '\n\n' + f.name.value + '\n' + f.email.value); });
}
const shut = () => { const m = $('#menu'); if (!m.hidden) { m.hidden = true; $('.bar__menu').textContent = 'Menu'; $('.bar__menu').setAttribute('aria-expanded', false); } };

/* ------------------------------------------------------------------ smooth on every computer */
/** When frames take too long the scenes are drawn with fewer pixels and simpler things far away, and with more again once there is room. */
const pace = {
  steps: [1], level: 0, win: [], good: 0, wait: 0, floor: 0, rose: -1e9, stuck: 0, was: 0, from: 0, held: 0,
  plan(best) { this.steps = [1, 0.84, 0.7, 0.58, 0.48].map((k) => best * k); },
  put(level, now) { this.level = level; this.wait = now + 600; this.good = this.stuck = 0; this.win = []; const d = this.steps[level], low = level > 2 ? 2 : 4; for (const s of [world, maq]) if (s) { s.q.dpr = d; s.q.samples = Math.min(s.q.most ?? (s.q.most = s.q.samples), low); s.q.lod = [3, 3.6, 4.6, 6, 8][level]; s.resize(); } },
  note(ms, now) {
    if (flat || ms <= 0) return; const last = this.steps.length - 1;
    if (ms > 260) { this.win = []; this.stuck += ms > 800 ? 2.5 : 1; if (this.stuck > 9 || (this.stuck > 7 && ms > 800)) stills('too slow'); else if (this.stuck > 5 && this.level < last) this.put(last, now); return; }
    this.stuck = 0; if (now < this.wait || this.win.push(ms) < 20) return; const mid = this.win.sort((a, b) => a - b)[10], was = this.was; this.win = []; this.was = 0;
    if (mid > 90 && this.level === last) return stills('too slow');
    if (was && mid > was * 0.93) { this.held = mid * 1.5; return this.put(this.from, now); }                    // fewer pixels did not help: the screen itself is held back, to save power for instance
    if (mid > Math.max(25, this.held) && this.level < last) { if (now - this.rose < 9000) this.floor = this.level + 1; this.was = mid; this.from = this.level; this.put(Math.min(last, this.level + (mid > 45 ? 2 : 1)), now); }
    else if (mid < 18.4 && this.level > this.floor && ++this.good > 16) { this.rose = now; this.put(this.level - 1, now); }
  },
};
/** Says why this computer should not draw the scenes, if there is a reason. */
function unfit() {
  const g = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); if (!g) return 'no 3D here'; const e = /Firefox/.test(navigator.userAgent) ? null : g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER));
  g.getExtension('WEBGL_lose_context')?.loseContext(); return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(n) ? 'no graphics card' : '';
}
/** Without 3D (no support, a lost graphics card, or far too slow) the page shows still pictures of the same scenes. */
let flat = null;
function stills(why) {
  if (flat) return; console.info('Still pictures:', why); world = null; maq = null; document.body.classList.add('is-flat'); $$('canvas.land,.shape__view canvas,.table__view canvas').forEach((c) => c.remove()); $('.shape__pins').replaceChildren();
  flat = { land: new Flat($('.stage__land'), !calm), end: new Flat($('.end__view'), !calm), shape: new Flat($('.shape__view'), false), table: new Flat($('.table__view'), false) };
}
/** The sharpest picture this screen gets: never more than its own pixels, and a bound for very large screens. */
const sharp = () => +(Q.get('dpr') || Math.min(devicePixelRatio, 1.6, Math.max(0.75, Math.sqrt(3.4e6 / (innerWidth * innerHeight)))));

/* ------------------------------------------------------------------ start */
const nap = (ms) => new Promise((r) => setTimeout(r, ms)), rest = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 400 }) : setTimeout(r, 30)));
async function start() {
  const load = (v) => $('.curtain').style.setProperty('--load', v); load(0.15); wire(); measure(); const only = (Q.get('only') || 'land,models,table').split(','), dpr = sharp(), any = manual || Q.has('dpr') || Q.has('any'); pace.plan(dpr); if (Q.has('flat')) stills('asked for'); else if (!any) { const why = unfit(); if (why) stills(why); }
  if (only.includes('land') && !flat) { load(0.4); try { world = await World.open(el.land, window.BASE ?? Q.get('base') ?? '../real/a/', { dpr, samples: +(Q.get('ms') || 4), shadow: +(Q.get('sh') || 2048), taps: +(Q.get('taps') || 10), any, day: DAYS, keep: manual, half: narrow() || Q.has('half') }); el.land.addEventListener('webglcontextlost', () => stills('lost')); } catch (e) { stills(e.message); } }
  load(1); measure(); if (!manual) requestAnimationFrame(function f(t) { requestAnimationFrame(f); const n = t / 1000, ms = (n - last) * 1000, dt = clamp(n - last, 0, 0.05); last = n; if (document.hidden) return; try { tick(dt); } catch (e) { if (flat) throw e; console.error(e); stills(e.message); } if (!Q.has('dpr')) pace.note(ms, t); });
  await rest(); document.body.classList.remove('is-loading');
  if (!flat && (only.includes('models') || only.includes('table'))) { await rest(); const c = document.createElement('canvas'); c.addEventListener('webglcontextlost', () => stills('lost')); try { maq = new Maquette(c, { dpr, samples: +(Q.get('ms') || 4), shadow: +(Q.get('sh') || 2048), taps: +(Q.get('taps') || 16), any, keep: manual }); } catch (e) { stills(e.message); window.ready = true; return; } if (manual) maq.fast = true; $('.shape__view').appendChild(c); maq.resize(); const jobs = [...(only.includes('models') ? kits.ORDER.map((n) => () => maq.add(n, kits[n]())) : []), ...(only.includes('table') ? [() => { maq.papers(papers()); maq.add('table', table()); }] : [])];
    /* the models are put together one at a time between frames, the ones a visitor is about to see first */
    const soon = () => manual || near(el.shape, vh * 2) || near(el.table, vh * 2); for (const t = performance.now(); performance.now() - t < 2600 && !soon();) await nap(100); while (jobs.length && maq) { await rest(); if (!soon()) await nap(350); if (!maq) break; (near(el.table, vh) && only.includes('table') && !maq.models.has('table') ? jobs.pop() : jobs.shift())(); if (Q.has('fall') && maq.models.size > 1) throw new Error('a made-up failure'); } }
  window.ready = true;
}
/* for stills and films: put the page at a place and a moment, and draw once */
window.page = { T, LOOK, stage, shape, seat, get world() { return world; }, get maq() { return maq; }, get india() { return india; }, get stream() { return stream; }, tick, go, place, pace, still(y, t = 6, n = 1) { scrollTo(0, y); time = t; for (let i = 0; i < n; i++) tick(1 / 30); } };
start().catch((e) => { console.error(e); window.fail = String(e && e.stack || e); document.body.classList.remove('is-loading'); stills('failed'); });
