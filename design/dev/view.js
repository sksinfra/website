// node -r ./disk.js view.js '<json list of {n, s, look:[[s,r,u of the target],[s,r,u of the eye]], t}>' [w] [h] [query]   the land from any place, at a sector's moment → out/n/v-<n>.png
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const [list, w = 1200, h = 750, query = 'ms=4&taps=8&sh=2048&dpr=1'] = process.argv.slice(2), T0 = Date.now(), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: +w, height: +h } })).newPage();
  p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 500))); p.on('console', (m) => { if (/error|warn/.test(m.type())) console.log(m.type(), m.text().slice(0, 300)); });
  await p.goto(`http://127.0.0.1:8900/__dev/next/index.html?manual&only=land&base=../out/pack/&${query}`); await p.waitForFunction(() => window.ready || window.fail, null, { timeout: 200000 }); const fail = await p.evaluate(() => window.fail); if (fail) throw new Error(fail);
  for (const o of JSON.parse(list)) { const d = await p.evaluate(({ s = 0, look, t = 14.2 }) => { const S = page.stage; S.k = -9; page.still(page.place('s' + s), 8); if (look) { S.look = look; S.aim = look; S.lookK = 1; } page.still(page.place('s' + s), t); S.look = null; S.aim = null; S.lookK = 0; return document.querySelector('.land').toDataURL('image/png'); }, o); fs.writeFileSync(`out/n/v-${o.n}.png`, Buffer.from(d.split(',')[1], 'base64')); }
  console.log('done', Math.round((Date.now() - T0) / 1000), 's'); await b.close();
})().catch((e) => { console.log('ERR', e.message.slice(0, 900)); process.exit(1); });
