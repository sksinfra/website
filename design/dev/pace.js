// node pace.js   the speed guard of the page, fed with made-up frame times: does it settle where it should?
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.goto('http://127.0.0.1:8900/__dev/next/index.html?manual&only=none'); await p.waitForFunction(() => window.ready);
  const r = await p.evaluate(() => {
    const fresh = () => { const q = Object.create(page.pace); Object.assign(q, { steps: [], level: 0, win: [], good: 0, wait: 0, floor: 0, rose: -1e9, stuck: 0, was: 0, from: 0, held: 0 }); q.plan(1); return q; };
    const run = (name, cost, seconds, want) => { const q = fresh(), path = [0]; let t = 0, flat = 0; const put = q.put; q.put = function (l, n) { put.call(this, l, n); path.push(`${l} at ${(n / 1000).toFixed(1)} s`); }; for (let i = 0; t < seconds * 1000; i++) { const ms = cost(q.steps[q.level], t, i, q.level); t += ms; q.note(ms, t); if (document.body.classList.contains('is-flat')) { flat = t; break; } } const end = flat ? `stills at ${(flat / 1000).toFixed(1)} s` : q.level; return `${String(end) === String(want) || (want === 'stills' && flat) ? 'ok  ' : 'BAD '} ${name}: ${path.join(' > ')}${flat ? ' > ' + end : ''}`; };
    const vs = (ms) => Math.max(16.7, ms), jitter = (i) => ((i * 7919) % 13) / 13 * 3;
    return [
      run('fast computer', (k, t, i) => vs(5 + 7 * k * k) + jitter(i) * 0.3, 40, 0),
      run('fast computer with hiccups', (k, t, i) => (i % 47 === 0 ? 420 : vs(5 + 7 * k * k)), 40, 0),
      run('fast screen, 120 a second', (k, t, i) => 8.3 + jitter(i) * 0.2, 40, 0),
      run('office laptop', (k, t, i) => 8 + 55 * k * k + jitter(i), 40, 4),
      run('a little too slow', (k, t, i) => 6 + 24 * k * k + jitter(i), 60, 1),
      run('phone saving power, 30 a second', (k, t, i) => 33.3, 60, 0),
      run('slow only for a while', (k, t, i) => (t < 6000 ? 8 + 40 * k * k : vs(4 + 8 * k * k)), 90, 0),
      run('no graphics card', (k, t, i) => 300 + 900 * k * k, 60, 'stills'),
    ];
  });
  console.log(r.join('\n')); await b.close();
})().catch((e) => { console.log('ERR', e.message.slice(0, 600)); process.exit(1); });
