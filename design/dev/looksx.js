// node looksx.js <json [[name, sector, to, from|near]]> <w> <h> <dpr>   tries close-ups from the command line
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [list, w = 960, h = 600, dpr = 0.6] = process.argv.slice(2), br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await br.newContext({ viewport: { width: +w, height: +h } })).newPage();
  p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 400)));
  await p.goto(`http://127.0.0.1:8900/__dev/next/index.html?manual&only=land&ms=4&taps=8&sh=2048&dpr=${dpr}`); await p.waitForFunction(() => window.ready || window.fail, null, { timeout: 200000 }); const f = await p.evaluate(() => window.fail); if (f) { console.log('FAIL', f.slice(0, 1200)); process.exit(1); }
  for (const [n, s, to, from] of JSON.parse(list)) { const d = await p.evaluate(([s, to, from]) => { const S = page.stage; page.still(page.place('s' + s), 8); S.look = [to, from]; S.aim = S.look; S.lookK = 1; page.still(page.place('s' + s), 8); S.look = null; S.aim = null; S.lookK = 0; return document.querySelector('.land').toDataURL('image/jpeg', 0.95); }, [s, to, from]); fs.writeFileSync(`out/n/lk-${n}.jpg`, Buffer.from(d.split(',')[1], 'base64')); }
  await br.close();
})().catch((e) => { console.log('ERR', e.message.slice(0, 500)); process.exit(1); });
