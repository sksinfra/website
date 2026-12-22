// node guard.js <flat|pace|calm> [url] [part] [parts]   how the page behaves without 3D, on a slow computer, and with reduced motion
const { chromium } = require('playwright');
(async () => {
  const [mode, base = 'http://127.0.0.1:8900/__dev/next/index.html?base=../out/pack/', part = '0', parts = '1'] = process.argv.slice(2), T0 = Date.now(), sec = () => ((Date.now() - T0) / 1000).toFixed(1) + ' s';
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const size = mode === 'flat' ? [1440, 900] : mode === 'pace' ? [560, 360] : [1000, 640];
  const p = await (await b.newContext({ viewport: { width: size[0], height: size[1] }, reducedMotion: mode === 'calm' ? 'reduce' : 'no-preference' })).newPage(), bad = [];
  p.on('pageerror', (e) => bad.push('script: ' + e.message.slice(0, 300))); p.on('console', (m) => { if (/Still pictures/.test(m.text())) console.log(sec(), m.text().slice(0, 200)); else if (m.type() === 'error' && !/WebGL|GPU stall/.test(m.text())) bad.push('console: ' + m.text().slice(0, 300)); }); p.on('requestfailed', (r) => bad.push('missing: ' + r.url().slice(0, 160))); p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url().slice(0, 160)); });
  const url = new URL(base); if (mode === 'pace') url.searchParams.set('any', ''); if (mode === 'calm') for (const [k, v] of [['dpr', '0.3'], ['ms', '0'], ['taps', '4'], ['sh', '512']]) url.searchParams.set(k, v);
  await p.goto(url.href); await p.waitForFunction(() => !document.body.classList.contains('is-loading'), null, { timeout: 60000 }); console.log(sec(), 'open');
  if (mode === 'pace') {
    let was = ''; for (let i = 0; i < 70; i++) { const s = await p.evaluate(() => JSON.stringify({ level: page.pace.level, dpr: page.world?.q.dpr, lod: page.world?.q.lod, flat: document.body.classList.contains('is-flat') })); if (s !== was) console.log(sec(), s); was = s; if (/"flat":true/.test(s)) break; await p.waitForTimeout(700); }
    await p.waitForTimeout(1200); await p.screenshot({ path: 'out/n/g-pace.png' });
  } else {
    const shots = await p.evaluate(() => { const v = innerHeight, T = page.T, top = (q) => document.querySelector(q).getBoundingClientRect().top + scrollY, thru = (q, f) => top(q) + f * (document.querySelector(q).offsetHeight - v); return { hero: 0, words: 1.75 * v, bridge: (T.b0 + (T.b1 - T.b0) * 0.52) * v, water: (T.s0 + T.step * 4 + 0.15) * v, models: thru('.shape', 0.3), india: top('.india'), carry: top('.carry') + 60, seat: thru('.table', 0.44), touch: top('.touch'), end: document.documentElement.scrollHeight }; });
    for (const n of Object.keys(shots).filter((_, i, l) => Math.floor(i * parts / l.length) === +part)) { await p.evaluate((y) => scrollTo(0, y), shots[n]); await p.waitForTimeout(mode === 'flat' ? 1500 : 2600); await p.screenshot({ path: `out/n/g-${mode}-${n}.png` }); }
  }
  console.log(sec(), bad.length ? 'PROBLEMS\n' + bad.join('\n') : 'no script errors, nothing missing'); await b.close();
})().catch((e) => { console.log('ERR', e.message.slice(0, 700)); process.exit(1); });
