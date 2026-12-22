// node time4.js <w> <h> <query> <x list>   seconds for one frame of the land at several places (after a warm-up frame)
const { chromium } = require('playwright');
(async () => {
  const [w, h, q, xs] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: +w, height: +h } })).newPage();
  await p.goto('http://127.0.0.1:8900/__dev/next/index.html?manual&only=land&base=../out/pack/&' + q); await p.waitForFunction(() => window.ready); const o = [];
  await p.evaluate(() => { page.still(0); const g = document.querySelector('.land').getContext('webgl2'); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); });
  for (const x of xs.split(',')) o.push(x + ': ' + await p.evaluate((x) => { const t = performance.now(); page.still(x * innerHeight); const g = document.querySelector('.land').getContext('webgl2'); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); return ((performance.now() - t) / 1000).toFixed(2); }, x));
  console.log(q, o.join('  ')); await b.close();
})();
