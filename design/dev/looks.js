// node looks.js <from> <to> <w> <h> <dpr>   renders the close-up behind each scope item, straight from the canvas
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [a, b, w, h, dpr] = process.argv.slice(2).map(Number), br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await br.newContext({ viewport: { width: w, height: h } })).newPage();
  p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 400)));
  await p.goto(`http://127.0.0.1:8900/__dev/next/index.html?manual&only=land&ms=4&taps=8&sh=2048&dpr=${dpr}`); await p.waitForFunction(() => window.ready || window.fail, null, { timeout: 200000 });
  for (let i = a; i < b; i++) { const s = Math.floor(i / 3), j = i % 3, d = await p.evaluate(([s, j]) => { const S = page.stage; page.still(page.place('s' + s), 8); S.look = page.LOOK[s][j]; S.lookK = 1; page.still(page.place('s' + s), 8); S.look = null; S.lookK = 0; return document.querySelector('.land').toDataURL('image/jpeg', 0.95); }, [s, j]); fs.writeFileSync(`out/n/look-${s + 1}-${j + 1}.jpg`, Buffer.from(d.split(',')[1], 'base64')); }
  await br.close();
})();
