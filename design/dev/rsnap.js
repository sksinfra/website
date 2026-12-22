// node rsnap.js <out prefix> <w> <h> <json list of {n, o}> [query]   renders the landscape at several moments, one PNG each
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [out, w, h, list, query = ''] = process.argv.slice(2), T0 = Date.now();
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: +w, height: +h } })).newPage();
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(m.type(), m.text().slice(0, 900)); });
  p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 900)));
  await p.goto('http://127.0.0.1:8900/__dev/' + (process.env.PAGE || 'real.html') + '?' + query);
  await p.waitForFunction(() => window.ready || window.fail, null, { timeout: 180000 });
  const fail = await p.evaluate(() => window.fail); if (fail) { console.log('FAIL', fail.slice(0, 3000)); await b.close(); process.exit(1); }
  console.log('ready', Date.now() - T0, 'ms', JSON.stringify(await p.evaluate(() => ({ ...world.times, trees: world.flora?.counts }))));
  for (const { n, o } of JSON.parse(list)) {
    const d = await p.evaluate((o) => window.grab(o), o);
    const at = o.spots && await p.evaluate((q) => q.map((a) => world.spot(...a).map((v) => +v.toFixed(1))), o.spots); if (at) console.log('spots', n, JSON.stringify(at));
    fs.writeFileSync(`${out}${n}.png`, Buffer.from(d.split(',')[1], 'base64')); console.log(n, Math.round(await p.evaluate(() => window.ms)), 'ms');
  }
  await b.close();
})();
