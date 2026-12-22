// node open.js [url]   the opening curtain in the page's own loop, slowed down so that it can be photographed
const { chromium } = require('playwright');
(async () => {
  const [url = 'http://127.0.0.1:8900/__dev/next/index.html?base=../out/pack/&only=land&ms=0&taps=4&sh=512&dpr=0.4'] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 960, height: 600 } })).newPage();
  await p.goto(url, { waitUntil: 'commit' }); await p.addStyleTag({ content: '.curtain{transition:clip-path 16s cubic-bezier(.7,0,.12,1),opacity 5s 14s,visibility 0s 20s!important}' }).catch(() => {});
  await p.waitForFunction(() => document.body && !document.body.classList.contains('is-loading'), null, { timeout: 60000 }); const t = Date.now();
  for (let i = 0; i < 9; i++) { await p.waitForTimeout(Math.max(0, t + i * 2100 - Date.now())); await p.screenshot({ path: `out/n/o${i}.png` }); } console.log('done', Date.now() - t); await b.close();
})().catch((e) => { console.log('ERR', e.message.slice(0, 700)); process.exit(1); });
