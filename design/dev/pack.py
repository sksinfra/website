# pack.py [out.html]   puts the whole prototype into one HTML file that opens without a server
import base64, os, re, subprocess, sys
OUT = sys.argv[1] if len(sys.argv) > 1 else 'out/prototype.html'; ES = os.environ.get('ESBUILD', '../build/node_modules/.bin/esbuild')
js = subprocess.run([ES, 'next/main.js', '--bundle', '--minify', '--format=iife', '--target=es2021', '--charset=utf8', '--legal-comments=none'], capture_output=True, text=True, check=True).stdout.replace('</script', '<\\/script')
css = subprocess.run([ES, 'next/next.css', '--minify', '--charset=utf8', '--target=chrome105,safari16,firefox110'], capture_output=True, text=True, check=True).stdout
b64 = lambda p: base64.b64encode(open(p, 'rb').read()).decode(); MIME = {'webp': 'image/webp', 'png': 'image/png', 'svg': 'image/svg+xml', 'woff2': 'font/woff2'}; uri = lambda p: f'data:{MIME[p.rsplit(".", 1)[1]]};base64,{b64(p)}'
css = re.sub(r'url\("?/__dev/d/([^")]+)"?\)', lambda m: f'url({uri("d/" + m[1])})', css); assert '/__dev' not in css
h = open('next/index.html').read(); h = h.replace('<link rel="stylesheet" href="next.css">', f'<style>{css}</style>')
h = re.sub(r'(src|href)="((?:t/|clients/|logo-)[^"]+)"', lambda m: f'{m[1]}="{uri("next/" + m[2])}"', h)
packs = ''.join(f'<script type="text/plain" id="pack-{f}">{b64("out/pack/" + f)}</script>\n' for f in sorted(os.listdir('out/pack'))) + ''.join(f'<script type="text/plain" id="pack-flat-{f}">{b64("out/flat/" + f)}</script>\n' for f in sorted(os.listdir('out/flat')) if f.endswith('.webp'))
shim = '''<script>/* the pictures of the landscape travel inside this file */
window.BASE='pack:';(function(F){window.fetch=function(u,o){if(typeof u!=='string'||u.indexOf('pack:')!==0)return F(u,o);var n=document.getElementById('pack-'+u.slice(5)),s=atob(n.textContent),b=new Uint8Array(s.length);for(var i=0;i<s.length;i++)b[i]=s.charCodeAt(i);n.remove();return Promise.resolve(new Response(new Blob([b],{type:/json$/.test(u)?'application/json':'image/webp'})))}})(window.fetch.bind(window));</script>
'''
a = re.search(r'<script type="module" src="main.js"></script>', h); assert a, 'main script'
h = h[:a.start()] + packs + shim + '<script>' + js + '</script>' + h[a.end():]
left = re.findall(r'(?:src|href)="(?!data:|#|mailto:|https://creativecommons)([^"]{1,80})"', h); print('still points outside:', left)
open(OUT, 'w').write(h); print(OUT, round(len(h) / 1e6, 2), 'MB, script', round(len(js) / 1e3), 'kB, style', round(len(css) / 1e3), 'kB')
