// node frames.js <html> <outdir> <scale> [ids,comma,separated]   one PNG per .frame
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
(async () => { const [f, out, s = 1, only = ''] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true }); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: +s });
  p.on('requestfailed', (r) => console.log('missing', r.url().split('/').slice(-2).join('/')));
  await p.goto('file://' + path.resolve(f)); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  for (const el of await p.$$('.frame')) { const id = await el.getAttribute('id'); if (only && !only.split(',').includes(id)) continue; await el.screenshot({ path: `${out}/${id}.png` }); }
  await b.close(); })();
