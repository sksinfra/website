// node thumbs.js <from> <to>   the 21 small pictures beside the scope items, from the land itself (later moment, so the train has arrived)
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [a, b] = process.argv.slice(2).map(Number), br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await br.newContext({ viewport: { width: 840, height: 660 } })).newPage();
  p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 400)));
  await p.goto('http://127.0.0.1:8900/__dev/next/index.html?manual&only=land&base=../out/pack/&ms=4&taps=8&sh=2048&dpr=0.8'); await p.waitForFunction(() => window.ready || window.fail, null, { timeout: 200000 });
  for (let i = a; i < b; i++) { const s = Math.floor(i / 3), j = i % 3, d = await p.evaluate(([s, j]) => { const S = page.stage; S.k = -9; page.still(page.place('s' + s), 8); S.look = page.LOOK[s][j]; S.aim = S.look; S.lookK = 1; page.still(page.place('s' + s), 14.2); S.look = null; S.aim = null; S.lookK = 0; return document.querySelector('.land').toDataURL('image/png'); }, [s, j]); fs.writeFileSync(`out/n/th-${s + 1}-${j + 1}.png`, Buffer.from(d.split(',')[1], 'base64')); }
  await br.close();
})().catch((e) => { console.log('ERR', e.message.slice(0, 500)); process.exit(1); });
