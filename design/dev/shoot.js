// node shoot.js <shots.json> <outdir> <part> <of> [only,names]   final stills as JPG, one browser page per shape
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [list, out, part = 0, of = 1, only = ''] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const all = JSON.parse(fs.readFileSync(list)).filter((j) => !only || only.split(',').includes(j.name)).filter((_, i) => i % of === +part);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const j of all) {
    const T = Date.now(), c = await b.newContext({ viewport: { width: j.w, height: j.h } }), p = await c.newPage(), bad = [];
    p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) bad.push(m.text().slice(0, 200)); }); p.on('pageerror', (e) => bad.push(e.message.slice(0, 200)));
    const q = new URLSearchParams({ ms: j.ms || 2, taps: 10, sh: j.sh || 4096, dpr: j.dpr || 2, signs: JSON.stringify(j.signs || []) });
    await p.goto('http://127.0.0.1:8900/__dev/real.html?' + q); await p.waitForFunction(() => window.ready || window.fail, null, { timeout: 180000 });
    const fail = await p.evaluate(() => window.fail); if (fail) { console.log(j.name, 'FAIL', fail.slice(0, 400)); await c.close(); continue; }
    const r = await p.evaluate((o) => { window.grab({ ...o }); return { jpg: world.canvas.toDataURL('image/jpeg', 0.93), at: o.spots && o.spots.map((a) => world.spot(...a).map((v) => +v.toFixed(1))) }; }, j.o);
    fs.writeFileSync(`${out}/${j.name}.jpg`, Buffer.from(r.jpg.split(',')[1], 'base64')); console.log(j.name, Date.now() - T, 'ms', r.at ? JSON.stringify(r.at) : '', [...new Set(bad)].join(' | ')); await c.close();
  }
  await b.close();
})();
