// node -r ./disk.js <script>   pages asked for at 127.0.0.1:8900 are read straight from disk: no server is needed
const pw = require('playwright'), fs = require('fs'), path = require('path');
const DEV = __dirname, ROOT = process.env.SITE || '/home/user/website', AT = 'http://127.0.0.1:8900';
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2' };
const serve = async (route) => {
  const p = decodeURIComponent(new URL(route.request().url()).pathname), [base, rel] = p.startsWith('/__dev/') ? [DEV, p.slice(7)] : [ROOT, p.slice(1)]; let f = path.normalize(path.join(base, rel));
  if (!f.startsWith(base)) return route.fulfill({ status: 403, body: '' });
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
  if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'not here' });
  return route.fulfill({ status: 200, contentType: MIME[f.split('.').pop()] ?? 'application/octet-stream', body: fs.readFileSync(f) });
};
const launch = pw.chromium.launch.bind(pw.chromium);
pw.chromium.launch = async (o) => {
  const b = await launch(o), make = b.newContext.bind(b); b.newContext = async (c) => { const x = await make(c); await x.route(AT + '/**', serve); return x; }; b.newPage = async (c) => (await b.newContext(c)).newPage(); return b;
};
