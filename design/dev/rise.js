// node rise.js <model> [w] [h]   how a model puts itself together: stills at rising clocks → out/n/r-<model>-<i>.png
const { chromium } = require('playwright');
(async () => {
  const [name, w = 960, h = 600] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: +w, height: +h } })).newPage();
  p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 300))); p.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 600)); });
  await p.goto('http://127.0.0.1:8900/__dev/next/index.html?manual&ms=0&taps=4&sh=1024&dpr=0.6&only=models'); await p.waitForFunction(() => window.ready || window.fail, null, { timeout: 90000 }); await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important}' });
  const at = [0.02, 0.45, 0.9, 1.3, 1.7, 2.1, 2.7, 6]; for (let i = 0; i < at.length; i++) { await p.evaluate(([n, c]) => { const s = document.querySelector('.shape'), o = ['amritsar', 'raebareli', 'jhansi', 'rdss', 'bhind'].indexOf(n), y = s.getBoundingClientRect().top + scrollY + (o + 0.5) / 5 * (s.offsetHeight - innerHeight); page.shape.name = n; page.shape.yaw = 0; page.shape.clock = c; page.still(y, 7, 1); }, [name, at[i] - 0.04]); await p.screenshot({ path: `out/n/r-${name}-${i}.png` }); }
  console.log(name, 'done'); await b.close();
})().catch((e) => { console.log('ERR', e.message.slice(0, 700)); process.exit(1); });
