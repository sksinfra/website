// node pages2.js <group> [names,with,commas]   stills of every page of the prototype → out/pg/<n>.jpg   groups: a b (land), c (models), d (flat pages), e (table), f g (phone)
const { chromium } = require('playwright'), fs = require('fs');
const model = (n, i, yaw = 0) => ({ n: 'm' + (i + 1), sel: '.shape', f: (i + 0.5) / 5, js: `page.shape.name="${n}";page.shape.clock=60;page.shape.yaw=${yaw};null` });
const seat = (k) => ({ n: 'w' + (k + 1), sel: '.table', f: 0.10 + 0.225 * (k + 0.55), js: `page.seat.clock=40;page.seat.yaw=${0.20 + k * Math.PI / 2};page.seat.dist=92;page.seat.at=1;null` });
const sector = (i) => ({ n: 's' + (i + 1), s: i, ...(i === 3 ? { js: 'page.still(scrollY,10.5);null', once: true } : {}) });
const tab = (id) => ({ n: 'd-' + id, sel: '.carry', f: 0, dy: 0.092, js: `document.querySelector("#tab-${id}").click();page.stream.show=1;for(let i=0;i<70;i++) page.tick(1/20); null`, once: true });
const phone = (n, o) => ({ n: 'ph-' + n, ...o });
const G = {
  a: { only: 'land', list: [{ n: 'h1', x: 0 }, { n: 'h2', x: 1.74 }, { n: 'b1', p: 0.14 }, { n: 'b2', p: 0.52 }, { n: 'b3', p: 0.95 }, sector(0)] },
  b: { only: 'land', list: [...[1, 2, 3, 4, 5, 6].map(sector), { n: 'z1', x: 999 }] },
  c: { only: 'models', list: ['amritsar', 'raebareli', 'jhansi', 'rdss', 'bhind'].map((n, i) => model(n, i)) },
  d: { only: 'none', list: [{ n: 'i1', sel: '.india', f: 0, js: 'for(let i=0;i<220;i++) page.tick(1/20); null', once: true }, { n: 'i2', sel: '.india', f: 0, js: 'document.querySelector("[data-state=\\"1\\"]").click();for(let i=0;i<90;i++) page.tick(1/20); null', once: true }, { n: 'c1', sel: '.clients', f: 0, js: 'for(let i=0;i<60;i++){dispatchEvent(new PointerEvent("pointermove",{clientX:560,clientY:470}));page.tick(1/20)} null', once: true }, tab('epc'), tab('ham'), tab('bot'), tab('item'), { n: 't1', sel: '.touch', f: 0, dy: 0.02 }] },
  e: { only: 'table', list: [{ n: 'w0', sel: '.table', f: 0.03, js: 'page.seat.clock=40;null' }, ...[0, 1, 2, 3].map(seat)] },
  f: { only: 'land', small: 1, list: [phone('1', { x: 0 }), phone('2', { x: 1.74 }), phone('3', { p: 0.52 }), phone('4', { s: 3, js: 'page.still(scrollY,10.5);null', once: true })] },
  g: { only: 'models,table', small: 1, list: [{ ...model('raebareli', 1), n: 'ph-5' }, phone('6', { sel: '.india', f: 0, js: 'for(let i=0;i<220;i++) page.tick(1/20); null', once: true }), { ...tab('ham'), n: 'ph-7', dy: 0.05 }, { ...seat(1), n: 'ph-8' }] },
};
(async () => {
  const id = process.argv[2], names = process.argv[3]?.split(','), g = { ...G[id], list: G[id].list.filter((o) => !names || names.includes(o.n)) }, T0 = Date.now(), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); fs.mkdirSync('out/pg', { recursive: true });
  const p = await (await b.newContext({ viewport: g.small ? { width: 390, height: 720 } : { width: 1440, height: 900 }, deviceScaleFactor: g.small ? 2 : 1.5, hasTouch: !!g.small, isMobile: !!g.small })).newPage(); p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 400)));
  await p.goto(`http://127.0.0.1:8900/__dev/next/index.html?manual&ms=4&taps=10&sh=2048&dpr=${g.small ? 2 : 1.5}&only=${g.only}&base=../out/pack/`); await p.waitForFunction(() => window.ready || window.fail, null, { timeout: 120000 }); await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
  for (const o of g.list) {
    await p.evaluate((o) => {
      const v = innerHeight, T = page.T; let y = 0; if (o.x !== undefined) y = o.x * v; if (o.p !== undefined) y = (T.b0 + (T.b1 - T.b0) * o.p) * v; if (o.s !== undefined) y = (T.s0 + T.step * o.s + T.hold * 0.45) * v;
      if (o.sel) { const n = document.querySelector(o.sel); y = n.getBoundingClientRect().top + scrollY + (o.f ?? 0) * Math.max(0, n.offsetHeight - v) + (o.dy ?? 0) * v; }
      page.still(y, 7, 1); if (o.js) { eval(o.js); if (!o.once) page.still(scrollY, 7.03, 1); }
    }, o);
    await p.waitForTimeout(300); await p.screenshot({ timeout: 120000, path: `out/pg/${o.n}.jpg`, type: 'jpeg', quality: 90 });
  }
  console.log(id, g.list.length, 'stills', Math.round((Date.now() - T0) / 1000), 's'); await b.close();
})().catch((e) => { console.log('ERR', e.message.slice(0, 600)); process.exit(1); });
