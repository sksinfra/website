// node count2.js <x list>   triangles, draw calls and where the time goes for one frame of the land
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await p.addInitScript(() => { const P = WebGL2RenderingContext.prototype; window.N = { tri: 0, calls: 0 }; const f = (n, t) => { const o = P[n]; P[n] = function (...a) { if (a[0] === this.TRIANGLES) { window.N.tri += t(a); window.N.calls++; } return o.apply(this, a); }; }; f('drawElements', (a) => a[1] / 3); f('drawArrays', (a) => a[2] / 3); f('drawElementsInstanced', (a) => a[1] / 3 * a[4]); f('drawArraysInstanced', (a) => a[2] / 3 * a[3]); });
  await p.goto('http://127.0.0.1:8900/__dev/next/index.html?manual&only=land&base=../out/pack/&dpr=0.3&ms=0&taps=4&sh=2048'); await p.waitForFunction(() => window.ready); await p.evaluate(() => page.still(0));
  for (const x of process.argv[2].split(',')) console.log('x', x, JSON.stringify(await p.evaluate((x) => { N.tri = N.calls = 0; const t = performance.now(); page.still(x * innerHeight); const g = document.querySelector('.land').getContext('webgl2'); const js = performance.now() - t; g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); return { triangles: Math.round(N.tri), calls: N.calls, script_ms: Math.round(js), all_ms: Math.round(performance.now() - t) }; }, x)));
  await b.close();
})();
