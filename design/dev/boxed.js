// node boxed.js <file.html> [w] [h] [query] [sandbox words]   opens the single file in a sandboxed frame, as a preview panel would, scrolls through it and reports errors → out/n/box-*.png
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const [file, w = '1000', h = '700', query = 'any&dpr=0.3&ms=0&taps=4&sh=512', box = 'allow-scripts'] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  fs.writeFileSync('out/box.html', `<!doctype html><body style="margin:0"><iframe sandbox="${box}" src="file://${path.resolve(file)}?${query}" style="border:0;width:100vw;height:100vh;display:block"></iframe>`);
  const p = await (await b.newContext({ viewport: { width: +w, height: +h } })).newPage(), bad = []; p.on('pageerror', (e) => bad.push(e.message.slice(0, 300))); p.on('console', (m) => { if (m.type() === 'error') bad.push('console: ' + m.text().slice(0, 300)); });
  await p.goto('file://' + path.resolve('out/box.html')); const T0 = Date.now(); let k; while (Date.now() - T0 < 60000) { k = p.frames()[1]; if (k && await k.evaluate(() => !!window.fail || (document.body && !document.body.classList.contains('is-loading'))).catch(() => false)) break; await p.waitForTimeout(300); }
  console.log('open after', Date.now() - T0, 'ms'); await p.waitForTimeout(5000);
  const say = async (n) => { await p.screenshot({ path: `out/n/box-${n}.png` }); console.log(n, JSON.stringify(await k.evaluate(() => ({ y: Math.round(scrollY), of: document.documentElement.scrollHeight, cls: (document.documentElement.className + ' / ' + document.body.className).trim(), fail: window.fail || null })).catch((e) => e.message.slice(0, 200)))); };
  await say('0'); for (const [i, s] of ['.shape', '.india', '.carry', '.table'].entries()) { await k.evaluate((s) => scrollTo(0, document.querySelector(s).offsetTop + 40), s); await p.waitForTimeout(5000); await say(String(i + 1)); }
  console.log('errors:', bad.length ? [...new Set(bad)] : 'none'); await b.close();
})().catch((e) => { console.log('ERR', e.message.slice(0, 600)); process.exit(1); });
