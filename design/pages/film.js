// node film.js <dir> <fps> <part> <of> <query> [t,t,t]   films motion.html frame by frame
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [dir, fps, part, of, query, list] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1280 / 1440 })).newPage();
  p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 500))); p.on('requestfailed', (r) => console.log('missing', r.url()));
  await p.goto('http://127.0.0.1:8900/__dev/d/motion.html?' + query); await p.waitForFunction(() => window.ready, null, { timeout: 60000 }); await p.evaluate(() => document.fonts.ready);
  const end = await p.evaluate(() => window.END), ts = list ? list.split(',').map(Number) : Array.from({ length: Math.floor(end * fps) + 1 }, (_, i) => i / fps), T0 = Date.now(); let n = 0;
  for (let i = 0; i < ts.length; i++) { if (i % of !== +part || i % (+process.env.EVERY || 1) || i >= (+process.env.TO || 1e9)) continue; const f = `${dir}/${String(i).padStart(5, '0')}.jpg`; if (!list && fs.existsSync(f)) continue; await p.evaluate((t) => window.seek(t), ts[i]); await p.screenshot({ path: f, type: 'jpeg', quality: 94 }); n++; }
  console.log('part', part, n, 'frames', ((Date.now() - T0) / Math.max(n, 1) / 1000).toFixed(2), 's each'); await b.close();
})();
