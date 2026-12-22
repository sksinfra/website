// node dbg.js [query]   opens the landscape and says what stops it; gives up after 40 s
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 320, height: 200 } })).newPage();
  p.on('console', (m) => { if (!/GPU stall/.test(m.text())) console.log(m.type(), m.text().slice(0, 1500)); }); p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 800), (e.stack || '').split('\n').slice(0, 4).join(' ')));
  p.on('requestfailed', (r) => console.log('failed', r.url())); p.on('response', (r) => { if (r.status() >= 400) console.log(r.status(), r.url()); });
  await p.goto('http://127.0.0.1:8900/__dev/real.html?' + (process.argv[2] || 'ms=1&taps=4&sh=512'));
  await p.waitForFunction(() => window.ready || window.fail, null, { timeout: 35000 }).catch(() => console.log('not ready after 35 s'));
  console.log('fail:', String(await p.evaluate(() => window.fail)).slice(0, 2500)); await b.close();
})();
