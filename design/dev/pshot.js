// node pshot.js <w> <h> <json list of {n, x | sel, f, t, k, js, wait}> [dpr] [query] [device px]   stills of the page. x: stage position in screens. sel + f: a section and how far through it
const { chromium } = require('playwright');
(async () => {
  const [w, h, list, dpr = '0.6', query = '', px = '1'] = process.argv.slice(2), T0 = Date.now(), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +px, hasTouch: +w < 700, isMobile: +w < 700 })).newPage();
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|willReadFrequently|404/.test(m.text())) console.log(m.type(), m.text().slice(0, 500)); }); p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 500), (e.stack || '').split('\n').slice(1, 3).join(' ')));
  await p.goto(`http://127.0.0.1:8900/__dev/next/index.html?manual&${new URLSearchParams({ ms: 2, taps: 6, sh: 2048, dpr, ...Object.fromEntries(new URLSearchParams(query)) })}`); await p.waitForFunction(() => window.ready || window.fail, null, { timeout: 200000 }); const f = await p.evaluate(() => window.fail); if (f) { console.log('FAIL', f.slice(0, 1500)); process.exit(1); }
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' }); await p.waitForTimeout(300); console.log('ready', Date.now() - T0);
  for (const o of JSON.parse(list)) {
    const r = await p.evaluate((o) => { let y = 0; if (o.x !== undefined) y = o.x * innerHeight; if (o.sel) { const n = document.querySelector(o.sel); y = n.getBoundingClientRect().top + scrollY + (o.f ?? 0) * Math.max(0, n.offsetHeight - innerHeight) + (o.dy ?? 0) * innerHeight; } page.still(y, o.t ?? 7, o.k ?? 1); let r = null; if (o.js) { r = eval(o.js); if (!o.once) page.still(scrollY, (o.t ?? 7) + 0.03, o.k2 ?? 1); } return r == null ? null : JSON.stringify(r); }, o);
    if (r) console.log(o.n, r.slice(0, 900)); await p.waitForTimeout(o.wait ?? 250); await p.screenshot({ path: `out/n/${o.n}.png`, ...(o.clip ? { fullPage: true, clip: await p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { x: 0, y: r.top + scrollY, width: r.width, height: r.height }; }, o.clip) } : {}) });
  }
  console.log('done', Date.now() - T0); await b.close();
})().catch((e) => { console.log('ERR', e.message.slice(0, 600)); process.exit(1); });
