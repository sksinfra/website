// node time3.js [query]   how long each part of the start takes, and a frame of each scene (software drawing: compare, do not quote)
const { chromium } = require('playwright');
(async () => {
  const q = process.argv[2] || '', b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await p.goto('http://127.0.0.1:8900/__dev/next/index.html?manual&only=none&' + q); await p.waitForFunction(() => window.ready);
  console.log(JSON.stringify(await p.evaluate(async () => {
    const o = {}, t = async (n, f) => { const a = performance.now(); const r = await f(); o[n] = Math.round(performance.now() - a); return r; };
    const { Maquette } = await import('./maquette.js'), kits = await import('./models.js'), { table, papers } = await import('./table.js');
    const c = document.createElement('canvas'); c.style.cssText = 'width:900px;height:600px'; document.body.append(c);
    const m = await t('open', () => new Maquette(c, { dpr: 0.5, samples: 0, shadow: 512, taps: 4, any: true, keep: true })); m.resize();
    for (const n of kits.ORDER) { const k = await t(n + ' plan', () => kits[n]()); await t(n + ' add', () => m.add(n, k)); }
    const p = await t('papers', () => papers()); await t('papers up', () => m.papers(p)); const k = await t('table plan', () => table()); await t('table add', () => m.add('table', k));
    const { gather, World } = await import('../real/world.js'); return o;
  }))); await b.close();
})();
