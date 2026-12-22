// node book.js <out.pdf|dir> [pages]   the book as a PDF, or its pages as pictures
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
(async () => { const [out, only = ''] = process.argv.slice(2); const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } }); const miss = new Set(); p.on('requestfailed', (r) => miss.add(r.url().split('/').pop()));
  await p.goto('file://' + path.resolve('book.html')); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  const bad = await p.evaluate(() => [...document.querySelectorAll('.page')].map((e, i) => { const r = e.getBoundingClientRect(); let low = 0, wide = 0; for (const c of e.querySelectorAll('*:not(.no)')) { const q = c.getBoundingClientRect(); if (q.height && !c.closest('.cover')) { low = Math.max(low, q.bottom - r.top); wide = Math.max(wide, q.right - r.left); } } return `${i + 1}:${Math.round(low)}/${Math.round(wide)}`; }));
  console.log('lowest/widest per page', bad.join(' ')); if (miss.size) console.log('missing', [...miss].join(' '));
  if (out.endsWith('.pdf')) await p.pdf({ path: out, width: '1600px', height: '900px', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
  else { fs.mkdirSync(out, { recursive: true }); const e = await p.$$('.page'); for (let i = 0; i < e.length; i++) if (!only || only.split(',').includes(String(i + 1))) await e[i].screenshot({ path: `${out}/${String(i + 1).padStart(2, '0')}.png` }); }
  await b.close(); })();
