// node full.js <html> <out.png> <width> <scale> [selector,selector]   the whole page, or parts of it
const { chromium } = require('playwright'); const path = require('path');
(async () => { const [f, out, w, s = 1, sel = ''] = process.argv.slice(2); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +w, height: +w < 700 ? 844 : 900 }, deviceScaleFactor: +s });
  p.on('requestfailed', (r) => console.log('missing', r.url().split('/').slice(-2).join('/'))); p.on('pageerror', (e) => console.log('error', e.message.slice(0, 300)));
  await p.goto('file://' + path.resolve(f)); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  const over = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, document.documentElement.scrollHeight]); console.log('page', over.join(' '));
  if (!sel) await p.screenshot({ path: out, fullPage: true }); else for (const q of sel.split(',')) { const e = await p.$(q); if (e) await e.screenshot({ path: out.replace('.png', '-' + q.replace(/\W/g, '') + '.png') }); else console.log('no', q); }
  await b.close(); })();
