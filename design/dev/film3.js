// node film3.js <dir> <w> <h> <fps> <part> <parts> [every] [query] [from-to,from-to…]   the walkthrough, or only some stretches of it (in seconds), frame by frame on a clock of its own, with a real pointer
const { chromium } = require('playwright');
(async () => {
  const [dir, w, h, fps, part, parts, every = 1, query = 'ms=2&taps=6&sh=2048&dpr=0.8', only = '0-1e9'] = process.argv.slice(2), spans = only.split(',').map((q) => q.split('-').map(Number)), W = +w, H = +h, T0 = Date.now();
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })).newPage();
  p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 400)));
  await p.goto(`http://127.0.0.1:8900/__dev/next/index.html?manual&base=../out/pack/&${query}`); await p.waitForFunction(() => (window.ready && page.maq?.models.has('table')) || window.fail, null, { timeout: 200000 });
  await p.addStyleTag({ content: '.curtain{background:rgb(23 57 63/.996)!important}' });      // a fully solid layer over the scene confuses the picture taking
  await p.waitForTimeout(2300); for (let i = 0; i < 2; i++) { await p.evaluate(() => { scrollTo(0, 0); page.tick(1 / 60); }); await p.screenshot(); }      // the first picture is there before the curtain is filmed
  const at = await p.evaluate(() => {
    const v = innerHeight, off = (s) => document.querySelector(s).getBoundingClientRect().top + scrollY, thru = (s) => document.querySelector(s).offsetHeight - v;
    document.body.classList.add('is-loading'); document.body.offsetWidth; for (const q of document.getAnimations()) q.finish();
    const c = document.createElement('div'); c.id = 'cursor'; c.style.cssText = 'position:fixed;left:0;top:0;z-index:999;pointer-events:none;will-change:transform'; c.innerHTML = '<svg width="24" height="34" viewBox="0 0 24 34" style="display:block;filter:drop-shadow(0 1px 2px rgb(0 0 0/.4))"><path d="M2 2v24l6-5.4 3.7 8.6 4.2-1.8-3.7-8.4H20z" fill="#17303a" stroke="#fff6e2" stroke-width="1.6" stroke-linejoin="round"/></svg>'; document.body.append(c);
    const seen = new Map(), W = page.world ?? { frame() {} }, M = page.maq, wf = W.frame.bind(W), mf = M.frame.bind(M), nil = () => {}; let now = 0; M.vp ??= new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    window.__film = (ms, y, px, py, shoot) => {
      W.frame = shoot ? wf : nil; M.frame = shoot ? mf : nil; now += ms; if (y !== null) scrollTo(0, y); c.style.transform = `translate(${px - 2}px,${py - 2}px)`; page.tick(ms / 1000);
      for (const q of document.getAnimations()) { let s = seen.get(q); if (s === undefined) { s = now; seen.set(q, s); q.pause(); } const e = q.effect.getComputedTiming().endTime; if (now - s >= e) q.finish(); else q.currentTime = now - s; }
    };
    return { v, T: page.T, shape: off('.shape'), shapeL: thru('.shape'), india: off('.india'), clients: off('.clients'), carry: off('.carry'), table: off('.table'), tableL: thru('.table'), touch: off('.touch'), end: document.documentElement.scrollHeight - v };
  });
  const S = (x) => x * at.v, G = (f) => at.shape + f * at.shapeL, K = (f) => at.table + f * at.tableL, s = (i, k = 0.05) => S(at.T.s0 + at.T.step * i + k);
  /* where the page is: time, place. Between the two marks of the drag the pointer moves the page itself. */
  const DRAG = [10.9, 17.0], Y = [[0, 0], [3.0, 0], [4.7, S(0.62)], [5.7, S(1.02)], [8.0, S(1.95)], [8.9, S(1.99)], [10.6, S(2.67)], [DRAG[0], S(2.67)], [DRAG[1], S(at.T.b1)], [17.7, S(4.97)], [19.8, s(0, 0.06)], [21.3, s(0, 0.34)], [22.8, s(1, 0.08)], [24.1, s(1, 0.34)], [25.6, s(2, 0.08)], [26.9, s(2, 0.34)], [28.4, s(3, 0.06)], [31.0, s(3, 0.30)], [32.5, s(4, 0.10)], [36.3, s(4, 0.16)], [38.0, s(5, 0.08)], [39.3, s(5, 0.34)], [40.8, s(6, 0.06)], [42.4, s(6, 0.34)],
    [44.4, G(0.01)], [49.8, G(0.06)], [50.7, G(0.24)], [53.6, G(0.30)], [54.9, G(0.64)], [57.6, G(0.70)], [59.6, at.india], [65.6, at.india], [66.9, at.clients + 60], [68.2, at.clients + 130], [69.6, at.carry + 74], [75.2, at.carry + 90], [77.0, K(0.0)], [78.6, K(0.03)], [79.6, K(0.20)], [81.6, K(0.24)], [82.6, K(0.44)], [84.4, K(0.48)], [86.2, at.touch + 40], [88.2, at.touch + 90], [90.0, at.end], [92.6, at.end]];
  /* monotone curve through the places, so that the page glides and rests without swinging back */
  const n = Y.length, d = Y.slice(1).map((q, i) => (q[1] - Y[i][1]) / (q[0] - Y[i][0])), m = Y.map((_, i) => (i === 0 || i === n - 1 || d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])));
  const place = (t) => { if (t >= DRAG[0] && t < DRAG[1]) return null; let i = 1; while (i < n - 1 && t > Y[i][0]) i++; const [a, ya] = Y[i - 1], [e, yb] = Y[i], L = e - a, k = Math.min(1, Math.max(0, (t - a) / L)); return ya * (1 + 2 * k) * (1 - k) ** 2 + m[i - 1] * L * k * (1 - k) ** 2 + yb * k * k * (3 - 2 * k) + m[i] * L * k * k * (k - 1); };
  /* where the pointer is: a point, or something on the page that it goes to */
  const mid = (q, fx = 0.5, fy = 0.5) => p.evaluate(([q, fx, fy]) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left + r.width * fx, r.top + r.height * fy]; }, [q, fx, fy]);
  const P = [[0, [0.62, 0.30]], [2.4, [0.56, 0.36]], [4.8, [0.74, 0.5]], [8.6, [0.6, 0.62]], [DRAG[0] - 0.4, '.track__grip'], [DRAG[0], '.track__grip'], [DRAG[1], [0.912, 0.744]], [18.4, [0.8, 0.42]], [21.5, [0.66, 0.34]], [27, [0.5, 0.42]], [31, [0.64, 0.4]], [33.0, '.row.is-on .scope li:nth-child(2) img'], [35.6, '.row.is-on .scope li:nth-child(2) img'], [36.6, [0.7, 0.42]], [42, [0.58, 0.36]], [45.2, [0.7, 0.36]], [46.6, [0.76, 0.5]], [49.0, [0.55, 0.5]], [50.4, [0.72, 0.4]], [56, [0.66, 0.46]], [59.6, [0.62, 0.4]], [61.4, [0.6, 0.56]], [62.6, '[data-state="1"]'], [63.2, '[data-state="1"]'], [64.8, [0.7, 0.5]], [68, [0.42, 0.5]], [70.9, '#tab-ham'], [71.4, '#tab-ham'], [73.0, '#tab-bot'], [73.5, '#tab-bot'], [75.6, [0.62, 0.5]], [82, [0.6, 0.42]], [86.4, [0.7, 0.4]], [87.2, '[data-office="Noida"]'], [88.2, '[data-office="Noida"]'], [90.6, [0.5, 0.3]], [92.6, [0.46, 0.34]]];
  const EVENTS = [[0.35, () => p.evaluate(() => document.body.classList.remove('is-loading'))], [DRAG[0], () => p.mouse.down()], [DRAG[1], () => p.mouse.up()], [46.6, () => p.mouse.down()], [49.0, () => p.mouse.up()], [63.0, () => p.mouse.click(...hand)], [71.2, () => p.mouse.click(...hand)], [73.3, () => p.mouse.click(...hand)]];
  const io = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2); let hand = [W * 0.62, H * 0.3], leg = 0, from = hand; const spot = async (q, f) => (typeof q === 'string' ? mid(q, f?.[0], f?.[1]) : [q[0] * W, q[1] * H]);
  const total = Math.floor(92.6 * fps), ms = 1000 / fps; let e = 0, drawn = 0;
  for (let i = 0; i <= total; i++) {
    const t = i / fps; while (leg < P.length - 1 && t >= P[leg][0]) { from = hand; leg++; } const a = P[Math.max(0, leg - 1)], z = P[leg], k = io(Math.min(1, Math.max(0, (t - a[0]) / (z[0] - a[0])))), to = await spot(z[1]).catch(() => hand); hand = [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k];
    while (e < EVENTS.length && t >= EVENTS[e][0]) await EVENTS[e++][1](); await p.mouse.move(...hand);
    const mine = Math.floor(i / 8) % +parts === +part, shoot = spans.some(([a, z]) => t >= a && t <= z) && (+every > 1 ? i % every === 0 && (i / every) % +parts === +part : mine); await p.evaluate((a) => window.__film(...a), [ms, place(t), ...hand, shoot]);
    if (shoot) { await p.screenshot({ path: `${dir}/${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 94 }); if (++drawn % 40 === 0) console.log(`part ${part}: ${drawn} drawn, at ${t.toFixed(1)} s of the film, ${Math.round((Date.now() - T0) / 1000)} s`); }
  }
  console.log('part', part, 'done,', drawn, 'frames,', Math.round((Date.now() - T0) / 1000), 's'); await b.close();
})().catch((e) => { console.log('ERR', e.message.slice(0, 900)); process.exit(1); });
