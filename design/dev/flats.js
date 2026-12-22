// node flats.js <part> <parts> [names,with,commas]   the still pictures behind next/flat.js, taken from the scenes themselves → out/flat/raw/*.png
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const [part, parts] = process.argv.slice(2, 4).map(Number), names = process.argv[4]?.split(','), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 300))); fs.mkdirSync('out/flat/raw', { recursive: true });
  const land = [['hero', 0], ['statement', 1.98], ['p0', 0.14], ['p1', 0.52], ['p2', 0.95], ...[0, 1, 2, 3, 4, 5, 6].map((i) => ['s' + i, i])], models = ['amritsar', 'raebareli', 'jhansi', 'rdss', 'bhind'], seats = [-1, 0, 1, 2, 3];
  const jobs = [...land.map(([n, k]) => ({ n, k, only: 'land' })), { n: 'evening', only: 'land' }, ...models.map((n) => ({ n, only: 'models' })), ...seats.map((k) => ({ n: k < 0 ? 'table' : 'seat' + k, k, only: 'table' }))].filter((j) => !names || names.includes(j.n)).filter((_, i, a) => Math.floor(i * parts / a.length) === part);
  for (const only of new Set(jobs.map((j) => j.only))) {
    await p.goto(`http://127.0.0.1:8900/__dev/next/index.html?manual&ms=4&taps=10&sh=2048&dpr=1&only=${only}&base=../out/pack/`); await p.waitForFunction(() => window.ready || window.fail, null, { timeout: 120000 });
    for (const j of jobs.filter((q) => q.only === only)) {
      const data = await p.evaluate(async ({ n, k, only }) => {
        const v = innerHeight, T = page.T, top = (q) => document.querySelector(q).getBoundingClientRect().top + scrollY; let c;
        if (only === 'land') { const x = n[0] === 'p' ? T.b0 + (T.b1 - T.b0) * k : n[0] === 's' && n !== 'statement' ? T.s0 + T.step * k + T.hold * 0.45 : k; const y = n === 'evening' ? document.documentElement.scrollHeight - v : x * v; page.still(y, n === 's3' ? 10.5 : 7, 1); if (n === 's3') page.still(y, 10.5, 1); c = document.querySelector('canvas.land'); }
        if (only === 'models') { const o = ['amritsar', 'raebareli', 'jhansi', 'rdss', 'bhind'].indexOf(n), s = document.querySelector('.shape'); page.shape.name = n; page.shape.clock = 60; page.still(top('.shape') + (o + 0.5) / 5 * (s.offsetHeight - v), 7, 1); c = document.querySelector('.shape__view canvas'); }
        if (only === 'table') { const s = document.querySelector('.table'); page.seat.clock = 40; if (k >= 0) { page.seat.yaw = 0.20 + k * Math.PI / 2; page.seat.dist = 92; page.seat.at = 1; } page.still(top('.table') + (k < 0 ? 0.03 : 0.10 + 0.225 * (k + 0.5)) * (s.offsetHeight - v), 7, 1); c = document.querySelector('.table__view canvas') ?? document.querySelector('.shape__view canvas'); }
        return c.toDataURL('image/png');
      }, j);
      fs.writeFileSync(`out/flat/raw/${j.n}.png`, Buffer.from(data.split(',')[1], 'base64')); console.log(j.n);
    }
  }
  await b.close();
})().catch((e) => { console.log('ERR', e.message.slice(0, 600)); process.exit(1); });
