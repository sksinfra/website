/*
 * The page. Scrolling moves the clock of the model behind it, the pointer holds its sun, and the words arrive with the road.
 * Without this file, or without WebGL, the page is still a page: every word is in the HTML.
 */
import Lenis from './vendor/lenis.mjs';
import { World } from './world/world.js';
import { makePath } from './world/land.js';

const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * k * (k * (k * 6 - 15) + 10);
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(hover: none)').matches;
const small = Math.min(screen.width, screen.height) < 620;

/* ------------------------------------------------------------------ the score: which moment belongs to which scroll position */
const el = { hero: $('.hero'), creed: $('.creed'), route: $('.route'), night: $('.night') };
const stops = $$('.stop'), goes = $$('.line button'), line = $('.line');
const INTRO = 45, TRAVEL = 70, REST = 45, STEP = TRAVEL + REST;       // hundredths of a screen
let vh = 1, score = [], cues = [], at = {};

function measure() {
  vh = $('.creed__pin').offsetHeight / 100;
  const top = (e) => e.getBoundingClientRect().top + scrollY, c = top(el.creed), r = top(el.route), n = top(el.night);
  at = { creed: c, route: r, night: n };
  score = [[0, 0], [c, 0.3], [c + 170 * vh, 0.52], [r, 0.62], [r + INTRO * vh, 0.74]];
  cues = [[r - 12 * vh, r + (INTRO + 12) * vh]];
  for (let k = 1; k <= 7; k++) {
    const arrive = r + (INTRO + (k - 1) * STEP + TRAVEL) * vh, leave = arrive + REST * vh;
    score.push([arrive, k, true], [leave, k + 0.05]);
    cues.push([arrive - 20 * vh, leave + 5 * vh]);
  }
  score.push([n - 6 * vh, 8, true]);
}
/** The clock at a scroll position. Between stops it eases out of one and into the next. */
function clockAt(y) {
  let i = 1;
  while (i < score.length - 1 && y > score[i][0]) i++;
  const [y0, c0] = score[i - 1], [y1, c1, soft] = score[i], k = clamp((y - y0) / (y1 - y0));
  if (calm) return k > 0.6 ? c1 : c0;
  return lerp(c0, c1, soft ? ease(k) : k);
}

/* ------------------------------------------------------------------ scrolling */
const lenis = calm || coarse ? null : new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
function goTo(y, seconds = 1.6) {
  if (lenis) lenis.scrollTo(y, { duration: seconds, easing: (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2) });
  else scrollTo({ top: y, behavior: calm ? 'auto' : 'smooth' });
}
const placeOf = (id) => id === 'top' || id === 'main' ? 0 : id === 'about' ? at.creed + 20 * vh : id === 'sectors' ? at.route + 20 * vh : id === 'contact' ? at.night : null;
const stopAt = (k) => at.route + (INTRO + (k - 1) * STEP + TRAVEL + 12) * vh;
function driveTo(k) { goTo(stopAt(k), clamp(1 + Math.abs(stopAt(k) - scrollY) / (240 * vh), 1.4, 3.6)); }

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href').slice(1), y = placeOf(id), target = document.getElementById(id);
  if (y == null || !target) return;
  e.preventDefault();
  menu(false);
  try { history.pushState(null, '', id === 'top' ? location.pathname : '#' + id); } catch { /* opened from a file */ }
  goTo(y, clamp(1 + Math.abs(y - scrollY) / (320 * vh), 1.4, 3.8));
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
});
goes.forEach((b) => b.addEventListener('click', () => driveTo(+b.dataset.go)));
stops.forEach((s) => s.addEventListener('focusin', () => { const k = +s.dataset.stop; if (k && !s.classList.contains('is-on')) driveTo(k); }));

/* ------------------------------------------------------------------ menu, on small screens */
const toggle = $('.bar__menu'), sheet = $('.menu');
function menu(open) {
  if (sheet.hidden === !open) return;
  sheet.hidden = !open;
  toggle.setAttribute('aria-expanded', open);
  toggle.firstElementChild.textContent = open ? 'Close' : 'Menu';
  root.classList.toggle('has-menu', open);
  document.body.style.overflow = open ? 'hidden' : '';
}
toggle.addEventListener('click', () => menu(sheet.hidden));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden) { menu(false); toggle.focus(); } });

/* ------------------------------------------------------------------ the statement, laid word by word */
const paved = $('[data-paved]'), words = [];
{
  const text = paved.textContent.trim().split(/\s+/);
  paved.textContent = '';
  text.forEach((w, i) => { const t = document.createElement('i'); t.textContent = w; if (i) paved.append(' '); paved.append(t); words.push(t); });
}
let laid = -1;
function pave(y) {
  const n = Math.round(clamp((y - at.creed + 28 * vh) / (150 * vh)) * (words.length + 2));
  if (n === laid) return;
  laid = n;
  words.forEach((w, i) => { w.className = i < n - 2 ? 'is-set' : i < n ? 'is-hot' : ''; });
}

/* ------------------------------------------------------------------ words that send the camera to look at something */
let looking = null;
$$('.looks button').forEach((b) => {
  const [s, r, u, near] = b.dataset.look.split(',').map(Number), to = { to: [s, r, u], near, b };
  const on = () => { looking = to; b.setAttribute('aria-pressed', 'true'); }, off = () => { if (looking === to) looking = null; b.setAttribute('aria-pressed', 'false'); };
  b.setAttribute('aria-pressed', 'false');
  b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') on(); });
  b.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') off(); });
  b.addEventListener('focus', () => { if (b.matches(':focus-visible')) on(); });
  b.addEventListener('blur', off);
  b.addEventListener('click', () => { if (coarse) (looking === to ? off : on)(); });
});

/* ------------------------------------------------------------------ the pointer holds the sun */
const hand = { x: 0, y: 0, tx: 0, ty: 0, held: 0, hold: 0 };
addEventListener('pointermove', (e) => {
  hand.tx = (e.clientX / innerWidth) * 2 - 1; hand.ty = (e.clientY / innerHeight) * 2 - 1; hand.hold = 1;
}, { passive: true });

/* ------------------------------------------------------------------ the headline, painted for the landscape */
const title = $('[data-title]');
function paintTitle() {
  const box = title.getBoundingClientRect(), stage = $('.world').getBoundingClientRect(), css = getComputedStyle(title), size = parseFloat(css.fontSize), k = Math.min(2, Math.max(1.5, devicePixelRatio));
  const pad = size * 0.2, x0 = box.left - pad, y0 = box.top - pad, w = Math.min(box.width, stage.width) + pad * 2, h = box.height + pad * 2;
  const cv = document.createElement('canvas'), g = cv.getContext('2d');
  cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
  g.scale(k, k);
  g.font = `400 expanded ${size}px Anek`; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
  let drawn = 0, set = 0;
  const gap = parseFloat(css.letterSpacing) || 0, range = document.createRange(), up = g.measureText('H').fontBoundingBoxAscent, walk = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  // letter by letter, each where the browser has set it, so the painted line and the typeset one are the same
  while (walk.nextNode()) {
    const t = walk.currentNode;
    for (let i = 0; i < t.length; i++) {
      if (t.data[i] === ' ' || t.data[i] === '\n') continue;
      range.setStart(t, i); range.setEnd(t, i + 1);
      const q = range.getBoundingClientRect();
      g.fillText(t.data[i], q.left - x0, q.top - y0 + up);
      drawn += g.measureText(t.data[i]).width + gap; set += q.width;
    }
  }
  if (Math.abs(drawn / set - 1) > 0.05) return null;                  // this browser cannot paint the letters at the width they are set in: leave the typeset line alone
  // no colour bleeds in at the edges of the letters
  const d = g.getImageData(0, 0, cv.width, cv.height);
  for (let i = 0; i < d.data.length; i += 4) d.data[i] = d.data[i + 1] = d.data[i + 2] = 255;
  return { picture: d, box: { x: (x0 - stage.left) / stage.width, y: (y0 + scrollY - stage.top - scrollY) / stage.height, w: cv.width / k / stage.width, h: cv.height / k / stage.height } };
}

/* ------------------------------------------------------------------ the plan of the road, with its seven stops */
const AT = [1700, 2310, 2800, 3400, 3960, 4495, 5205];
let plan = null;
function drawPlan(path) {
  const svg = $('.line__map'), W = svg.clientWidth, H = svg.clientHeight;
  if (!W || !H) { plan = null; return; }
  const a = path.at(1290), b = path.at(5560), P = (s) => { const p = path.at(s), k = (p.z - a.z) / (b.z - a.z); return [W / 2 + (p.x - lerp(a.x, b.x, k)) * 0.105, k * H]; };
  let d = '';
  for (let s = 1290; s <= 5560; s += 35) { const [x, y] = P(s); d += (d ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); }
  const bed = $('.line__bed'), done = $('.line__laid');
  bed.setAttribute('d', d); done.setAttribute('d', d);
  const L = done.getTotalLength(), len = AT.map((s) => { const y = P(s)[1]; let lo = 0, hi = L; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; done.getPointAtLength(m).y < y ? lo = m : hi = m; } return lo; });
  goes.forEach((g, i) => { const [x, y] = P(AT[i]); g.style.left = x + 'px'; g.style.top = y + 'px'; });
  done.style.strokeDasharray = L;
  plan = { done, dot: $('.line__front'), L, len };
}
function movePlan(c) {
  if (!plan) return;
  const { len, L, done, dot } = plan, i = Math.floor(c), k = c - i, l = c < 1 ? len[0] * clamp((c - 0.5) * 2) : c >= 7 ? lerp(len[6], L, clamp(c - 7)) : lerp(len[i - 1], len[i], k);
  done.style.strokeDashoffset = L - l;
  const p = done.getPointAtLength(l);
  dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y);
}

/* ------------------------------------------------------------------ cues: what is on, for the current scroll position */
let stage = null, dark = null;
function cue(y, clock) {
  let now = -1;
  cues.forEach(([a, b], k) => { if (y >= a && y <= b) now = k; });
  if (now !== stage) {
    stage = now;
    stops.forEach((s, k) => s.classList.toggle('is-on', k === now));
  }
  const near = Math.round(clamp(clock, 1, 7)), inRoute = y > at.route - 10 * vh && y < at.route + (INTRO + 7 * STEP + 8) * vh;
  line.classList.toggle('is-on', inRoute);
  goes.forEach((g, i) => { g.classList.toggle('is-past', i + 1 < near); i + 1 === near && inRoute && clock > 0.8 ? g.setAttribute('aria-current', 'true') : g.removeAttribute('aria-current'); });
  const d = clock > 6.62;
  if (d !== dark) { dark = d; root.classList.toggle('is-dark', d); }
  el.night.classList.toggle('is-on', y > at.night - 38 * vh);
  const here = y > at.night - 50 * vh ? 'contact' : y > at.route - 50 * vh ? 'sectors' : y > at.creed - 50 * vh ? 'about' : '';
  $$('.bar__links a').forEach((a) => { a.getAttribute('href') === '#' + here ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); });
}

/* ------------------------------------------------------------------ no WebGL: the same moments, as pictures */
let plates = null, plate = -1;
function hang() {
  root.classList.add('is-flat', 'is-live'); root.classList.remove('is-staged');
  drawPlan(makePath());
  plates = Array.from({ length: 11 }, () => { const i = new Image(); i.alt = ''; i.decoding = 'async'; $('.world').append(i); return i; });
}
function turn(y) {
  const k = y > at.night - 45 * vh ? 10 : stage >= 0 ? stage + 2 : y < at.creed - 35 * vh ? 0 : y < at.route - 14 * vh ? 1 : plate;
  if (k === plate || k < 0) return;
  plate = k;
  plates.forEach((p, i) => { if (Math.abs(i - k) < 2 && !p.src) p.src = `${$('.world').dataset.plates}${i}.webp`; p.classList.toggle('is-on', i === k); });
}

/* ------------------------------------------------------------------ go */
measure();
let world = null, words3d = null;
const dial = $('[data-dial]');
const state = { clock: clockAt(scrollY), t: 0, last: 0, live: 0, slow: 0, look: { to: [0, 0, 0], near: 0, k: 0 }, seen: 0, since: 0 };

function stand() {                                                    // everything that depends on the size of the window
  measure();
  drawPlan(world ? world.path : makePath());
  if (!world) return;
  world.resize();
  const y = scrollY;
  if (y < el.hero.offsetHeight) { words3d = paintTitle(); if (words3d) { words3d.box.y += y / $('.world').clientHeight; world.setWords(words3d.picture); } }
}

function draw(now) {
  const s = state, raw = now - s.last, dt = clamp(raw / 1000, 0, 0.05);
  s.last = now;
  if (lenis) lenis.raf(now);
  const y = scrollY, want = clockAt(y);
  s.clock = calm ? want : Math.abs(want - s.clock) > 1.5 && s.live === 0 ? want : lerp(s.clock, want, 1 - Math.exp(-dt * (lenis ? 14 : 9)));
  pave(y);
  cue(y, s.clock);
  if (plates) { turn(y); movePlan(s.clock); }
  if (!world) return;

  if (!calm) s.t += dt;
  s.live += dt;
  // a hand on the sun, or, where there is no pointer, a slow drift
  if (coarse && hand.hold < 1) { hand.tx = Math.sin(s.t * 0.21) * 0.75; hand.ty = -0.35 + Math.sin(s.t * 0.13) * 0.3; hand.held = lerp(hand.held, 0.8, dt); }
  const soft = 1 - Math.exp(-dt * 3.4);
  hand.x = lerp(hand.x, hand.tx, soft); hand.y = lerp(hand.y, hand.ty, soft); if (hand.hold) hand.held = lerp(hand.held, 1, 1 - Math.exp(-dt * 2.2));

  // first light: the mist sinks from the towers and the sun comes up
  const rise = calm ? 1 : 1 - (1 - clamp(s.live / 4.2)) ** 3, sway = 7 * clamp((s.live - 1.3) / 2.6) ** 2 * (3 - 2 * clamp((s.live - 1.3) / 2.6)),   // the camera leans with the pointer only once the headline has changed hands
    tweak = s.clock < 0.2 && (rise < 1 || sway < 7) ? { sway, mt: lerp(148, 16, rise), md: lerp(0.036, 0.03, rise), s: lerp(100, 150, rise), u: lerp(66, 44, rise), el: lerp(3, 8, rise) } : undefined;
  if (words3d && (tweak || s.fresh)) { world.placeWords(words3d.box, { tweak }); s.fresh = !!tweak; }

  const L = s.look, aim = looking && 1;
  if (aim) { const f = L.k < 0.02 ? 1 : 1 - Math.exp(-dt * 3); L.to = L.to.map((v, i) => lerp(v, looking.to[i], f)); L.near = lerp(L.near, looking.near, f); }
  L.k = calm ? (aim ? 1 : 0) : lerp(L.k, aim ? 1 : 0, 1 - Math.exp(-dt * 2.6)); world.look = L;

  const show = s.clock < 0.34 ? 1 - clamp((s.clock - 0.2) / 0.14) : 0;
  world.frame({ clock: s.clock, time: s.t, px: calm ? 0 : hand.x, py: calm ? 0 : hand.y, held: calm ? 0 : hand.held, tweak, words: words3d ? show : 0, sink: 235 * clamp((s.clock - 0.015) / 0.26) ** 1.5 });
  if (s.live > dt && !s.seen) { s.seen = 1; root.classList.add('is-live'); }
  if (s.seen === 1 && words3d && s.live > 1.15) { s.seen = 2; root.classList.add('is-staged'); }          // from here on the headline in the landscape speaks alone
  movePlan(s.clock);
  if (s.clock < 0.3) {
    const { sun, heading } = world.now, b = Math.atan2(sun[0], -sun[2]) - heading;
    dial.setAttribute('transform', `rotate(${(b * 57.3 + 180).toFixed(1)}) scale(1 ${clamp(0.35 / Math.max(sun[1], 0.05), 0.55, 1.25).toFixed(2)})`);
  }

  // stay smooth: give up resolution before frames, and the live model before both
  if (s.live > 1.2 && raw > 0 && raw < 900 && !s.fixed) {
    s.slow = lerp(s.slow, raw, 0.06); s.since += raw;
    if (s.slow > 25 && s.since > 1300) {
      if (world.q.dpr > 0.66) { world.q.dpr = Math.max(0.65, world.q.dpr * (s.slow > 60 ? 0.6 : 0.84)); world.resize(); s.slow = 16; } else if (s.slow > 70) { world = null; hang(); }
      s.since = 0;
    }
  }
}
function run(now) { requestAnimationFrame(run); if (!state.manual) draw(now); }

async function start() {
  try { await Promise.race([document.fonts.load('400 expanded 80px Anek', 'Paving'), new Promise((r) => setTimeout(r, 2500))]); } catch { /* the fallback font will do */ }
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 20)));
  try {
    world = new World($('#world'), { dpr: Math.min(devicePixelRatio, small ? 1.75 : 1.5), samples: 4, shadow: small ? 2048 : 3072, taps: small ? 9 : 14, any: location.search.includes('draw=always') });
    stand();
    state.fresh = true;
  } catch (e) { console.warn('The model could not start, so its pictures stand in for it.', e); world = null; hang(); }
}
let sizing = 0, wide = innerWidth;
addEventListener('resize', () => { if (coarse && innerWidth === wide) { measure(); return; } wide = innerWidth; clearTimeout(sizing); sizing = setTimeout(() => { stand(); state.fresh = true; }, 120); });
document.fonts?.ready.then(measure);
requestAnimationFrame(run);
start().then(() => {
  if (location.hash) { const y = placeOf(location.hash.slice(1)); if (y) { scrollTo(0, y); state.clock = clockAt(y); } }
});
// for tests: draw one exact moment
window.__sks = { state, hand, draw, goTo, get world() { return world; }, clockAt, stopAt, at: () => at };
