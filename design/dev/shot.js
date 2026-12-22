// node shot.js <page> <w> <h> <json list of {n, js, wait}> [dpr] [query]   opens a page, runs a line of script before each picture, one PNG each
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [page, w, h, list, dpr = '1', query = ''] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, reducedMotion: process.env.REDUCE ? 'reduce' : 'no-preference', hasTouch: +w < 700, isMobile: +w < 700 })).newPage();
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|willReadFrequently/.test(m.text())) console.log(m.type(), m.text().slice(0, 700)); }); p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 900), (e.stack || '').split('\n')[1] || ''));
  await p.goto('http://127.0.0.1:8900/__dev/' + page + (query ? '?' + query : '')); await p.waitForFunction(() => window.ready || window.fail, null, { timeout: 150000 }); const f = await p.evaluate(() => window.fail); if (f) console.log('FAIL', String(f).slice(0, 2000));
  for (const { n, js, wait } of JSON.parse(list)) { const r = js ? await p.evaluate(js) : null; if (r != null) console.log(n, typeof r === 'string' ? r : JSON.stringify(r)); if (wait) await p.waitForTimeout(wait); await p.screenshot({ path: `out/n/${n}.png` }); }
  await b.close();
})();
