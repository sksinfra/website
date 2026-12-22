# book.py   writes book.html, the numbered design book (1600 x 900 pages), from the pictures in out/book
import os, json
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); B = D + '/out/book/'
Image.MAX_IMAGE_PIXELS = None

def jpg(src, dst, box=None, w=None, q=88):
    i = Image.open(src).convert('RGB')
    if box: i = i.crop(box)
    if w and i.width > w: i = i.resize((w, round(i.height * w / i.width)), Image.LANCZOS)
    i.save(B + dst, quality=q, optimize=True, progressive=False); return i.size

jpg(D + '/out/before-hero.png', 'before.jpg'); jpg(D + '/stills/t1-hero.jpg', 'cover.jpg', w=2600, q=88); jpg(D + '/stills/t1-s8.jpg', 'dusk.jpg', w=2600, q=88)
# the whole home page on a desktop, cut at the edges of its sections
S = [('hero', 862), ('who', 1181), ('in', 310)] + [(f's{i}', 830) for i in range(1, 8)] + [('projects', 1175), ('presence', 918), ('clients', 850), ('delivery', 1133), ('work', 908), ('contact', 765), ('end', 1120)]
full = Image.open(B + 'd-full.png'); k = full.width / 1440; total = full.height / k
S[0] = ('hero', round(total - sum(h for _, h in S[1:])))
NUM = {'hero': 1, 'who': 2, 'in': 3, 's1': 4, 's2': 5, 's3': 6, 's4': 7, 's5': 8, 's6': 9, 's7': 10, 'projects': 11, 'presence': 12, 'clients': 13, 'delivery': 14, 'work': 15, 'contact': 16, 'end': 17}
COLS = [['hero', 'who', 'in', 's1'], ['s2', 's3', 's4', 's5'], ['s6', 's7', 'projects'], ['presence', 'clients', 'delivery'], ['work', 'contact', 'end']]
H = dict(S); y = 0; Y = {}
for n, h in S: Y[n] = y; y += h
over = ''
for c, names in enumerate(COLS):
    a = Y[names[0]]; h = sum(H[n] for n in names); jpg(B + 'd-full.png', f'over{c}.jpg', (0, round(a * k), full.width, round((a + h) * k)))
    over += f'<div class="col"><img src="out/book/over{c}.jpg">' + ''.join(f'<b class="n" style="top:{(Y[n] - a) / 1440 * 278 + 6:.1f}px">{NUM[n]}</b>' for n in names) + '</div>'
# the whole home page on a phone, in columns
ph = Image.open(B + 'p-full.png'); tops = json.load(open(D + '/out/tops.json')); phone = []   # tops: node tops.js
def top(name, k=0): return [y for y, _, n in tops if n.startswith(name)][k]
jobs = [y for y, _, n in tops if n == 'li' and top('section#projects') < y < top('section#presence')]; models = [y for y, _, n in tops if n == 'li.m']
edges = [0, top('div.core'), top('section#s1'), top('section#s3'), top('section#s5'), top('section#s7'), jobs[0], top('section#presence'), top('section#clients'), top('section#delivery'), models[1], top('section#work'), top('section#contact'), top('footer'), ph.height / 2]
for i in range(len(edges) - 1): jpg(B + 'p-full.png', f'ph{i:02}.jpg', (0, round(edges[i] * 2), ph.width, round(edges[i + 1] * 2)), w=640, q=86); phone.append(f'<img src="out/book/ph{i:02}.jpg">')
print('phone columns', [round(edges[i + 1] - edges[i]) for i in range(len(edges) - 1)])

pages = []
def page(html, cls=''): pages.append(f'<section class="page {cls}">{html}<span class="no">{len(pages) + 1}</span></section>')
def fig(img, tag, text='', w=None, cls=''): return f'<figure class="{cls}"' + (f' style="width:{w}px"' if w else '') + f'><img src="out/book/{img}.jpg"><figcaption><b class="n">{tag}</b>{text}</figcaption></figure>'
def sw(*c): return '<ul class="sw">' + ''.join(f'<li><i style="background:{h}"></i>{n}</li>' for h, n in c) + '</ul>'

page('<div class="pic"></div><div class="strip"></div><div class="words"><h1>Website designs for your approval</h1><div><p class="lead">Three themes to choose from. Then every page of the recommended one, on desktop and phone.</p><p>SKS Infra Projects Pvt. Ltd.<br>22 December 2026</p></div></div>', 'cover')

page('''<h2>What changed after your review</h2>
<div class="two"><figure><img src="out/book/before.jpg"><figcaption>Before: the version you reviewed</figcaption></figure><figure><img src="out/book/d-hero.jpg"><figcaption>Now: the same bridge in theme 1</figcaption></figure></div>
<div class="five">
<div><h3>“Way too lighter”</h3><p>The opening screen is a third less bright: 56% on average, down from 84%. No large area is white any more.</p></div>
<div><h3>“More real-like”</h3><p>Photographed rock, soil, grass and asphalt. Scanned trees and real skies. Vehicles, crews and machines modelled in detail.</p></div>
<div><h3>“The text is also not looking good over the visuals”</h3><p>Words now stand on solid ground, in calm sky or on a real road sign. Never across a busy picture.</p></div>
<div><h3>“Your pointer moves the sun shall be removed”</h3><p>Removed, with its dial. The light now changes only as you scroll through the day.</p></div>
<div><h3>“Animations and motions are good”</h3><p>Kept. The road still builds as you scroll. See page 21 and the film sent with this file.</p></div>
</div>''')

def card(i, name, img, rec, idea, rows): return f'<article><img src="out/book/{img}.jpg"><h3>Theme {i}: {name}' + ('<em>Recommended</em>' if rec else '') + f'</h3><p>{idea}</p><dl>' + ''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a, b in rows) + '</dl></article>'
page('<h2>Three themes</h2><div class="three">' + card(1, 'Daylight', 'd-hero', 1, 'Clear morning light above, words on solid ground below. The seam between them is a cut through a road, and its paving moves forward as you scroll.', [('Words stand on', 'Solid sage-green ground'), ('Strongest at', 'Easy reading, from the opening line to the contract table'), ('Keep in mind', 'The picture fills the upper part of the screen, not all of it')]) + card(2, 'Golden hour', 't2-hero', 0, 'Low, warm sun across the full screen. The headline sits in the calm part of the sky and everything else on a deep teal band.', [('Words stand on', 'Open sky and a teal band'), ('Strongest at', 'Mood and first impression'), ('Keep in mind', 'Every picture needs empty sky, which limits the site photographs you can use later')]) + card(3, 'Road signs', 't3-hero', 0, 'You drive the road just after rain, and the words are on the signs that stand over it.', [('Words stand on', 'Overhead signs that are part of the scene'), ('Strongest at', 'Being remembered. It is the most unusual of the three'), ('Keep in mind', 'Rail, water and power also have to speak through road signs')]) + '</div>')

def theme(i, name, first, idea, why, font, spec, colours, b, c, phones, capb, capc):
    page(f'<div class="side"><h2>Theme {i}<br>{name}</h2><p>{idea}</p>{why}<div class="spec">{spec}<p>{font}</p></div>{sw(*colours)}</div>' + fig(first, f'{i}A', 'Opening screen', cls='big'), 'open')
    page('<div class="left">' + fig(b, f'{i}B', capb) + fig(c, f'{i}C', capc) + '</div><div class="right">' + fig(phones[0], f'{i}D', 'Phone, opening') + fig(phones[1], f'{i}E', 'Phone, a sector') + '</div>', 'more')
theme(1, 'Daylight', 'd-hero', 'The landscape runs the full width of the screen. Below it, every word stands on solid ground.', '<h3>Why it is recommended</h3><ul class="why"><li>The easiest to read: headlines and text never sit on a picture.</li><li>Your own site photographs can replace any picture later without changing the layout.</li><li>It works the same way on a phone.</li></ul>', 'Mona Sans, set wide', '<span style="font:600 53px/1 \'Mona Sans\';font-stretch:112%;letter-spacing:-.03em">Aa Bridges</span>', [('#d3d8cc', 'Ground'), ('#12241d', 'Ink'), ('#0f3a2b', 'Deep green'), ('#00a651', 'SKS green'), ('#2b3032', 'Asphalt')], 'd-s3', 'd-projects', ('p-hero', 'p-s3'), 'A sector on the journey', 'Projects, drawn as cross-sections')
theme(2, 'Golden hour', 't2-hero', 'The picture fills the whole screen in late, warm light. The headline is large, dark and set in open sky, clear of the bridge.', '', 'Newsreader for headlines, Hanken Grotesk for text', '<span style="font:430 62px/1 Newsreader;font-variation-settings:\'opsz\' 72;letter-spacing:-.02em">Aa Bridges</span>', [('#e3cfae', 'Sand'), ('#1a2a30', 'Ink'), ('#17393f', 'Deep teal'), ('#f3e4ca', 'Cream'), ('#e9a13b', 'Amber')], 't2-s3', 't2-projects', ('t2p-hero', 't2p-s3'), 'A sector on the journey', 'Projects')
theme(3, 'Road signs', 't3-hero', 'The screen is a driver’s view of a wet road under a grey sky. The menu is a name plate, and the words are painted on the signs over the road.', '', 'Overpass, drawn from highway sign lettering', '<span style="font:700 57px/1 Overpass;letter-spacing:-.01em">Aa Bridges</span>', [('#00573a', 'Sign green'), ('#fbfdfa', 'Sign white'), ('#111a15', 'Black'), ('#6d7679', 'Wet asphalt')], 't3-s3', 't3-projects', ('t3p-hero', 't3p-s3'), 'A sector on the journey', 'Projects, as a destination board')

page(f'<h2>Theme 1, page by page: the home page</h2><p class="sub">The numbers match the larger pictures that follow. The wording is as you approved it; a few captions and the button “See our sectors” are new, and some small labels are gone.</p><div class="over">{over}</div>')
page('<div class="pair"><div class="stack">' + fig('d-hero', 1, 'Opening') + fig('d-in', 3, 'The start of the sector journey') + '</div>' + fig('d-who', 2, 'Who we are. A drill core through a road, with the three promises beside it') + '</div>', 'plain')
page('<div class="quad">' + fig('d-s1', 4, 'Expressways') + fig('d-s2', 5, 'Highways') + fig('d-s3', 6, 'Bridges & Flyovers') + fig('d-s4', 7, 'Railways') + '</div>', 'plain')
page('<div class="quad">' + fig('d-s5', 8, 'Water') + fig('d-s6', 9, 'Transmission') + fig('d-s7', 10, 'Integrated Infrastructure') + '<div class="aside"><h3>How the journey works</h3><p>As you scroll, the camera flies along one road and the day passes from morning to evening.</p><p>The paved strip under the picture moves forward and stops above the sector you are in.</p><p>Point at a line, such as “Flyovers and viaducts”, and the camera goes to look at it.</p></div></div>', 'plain')
page('<div class="pair">' + fig('d-projects', 11, 'Projects. Each drawing is a typical cross-section for that kind of work') + fig('d-presence', 12, 'Where we work. The relief is made from real elevation data') + '</div>', 'plain')
page('<div class="pair">' + fig('d-clients', 13, 'Clients') + fig('d-delivery', 14, 'How we deliver. The paved part shows what SKS carries under each contract') + '</div>', 'plain')
page('<div class="pair">' + fig('d-work', 15, 'Work with us. Four lanes, one for each kind of visitor') + fig('d-contact', 16, 'Contact') + '</div>', 'plain')
page('<div class="pair tri">' + fig('d-end', 17, 'Footer') + '<div class="stack">' + fig('d-priv', 18, 'Privacy policy') + fig('d-lost', 19, 'Page not found') + '</div></div>', 'plain')
page('<h2>Theme 1 on a phone: the home page</h2><p class="sub"><b class="n">20</b> The page runs from column to column, and continues on the next page.</p><div class="ph">' + ''.join(phone[:8]) + '</div>')
page('<div class="ph up">' + ''.join(phone[8:]) + '</div>', 'plain')
page('<div class="scr">' + fig('p-menu', 21, 'Menu, open') + fig('p-priv', 22, 'Privacy policy') + fig('p-priv2', 22, 'Privacy policy, further down') + fig('p-lost', 23, 'Page not found') + '</div>', 'plain')
page('<h2>How it moves</h2><p class="sub">Six moments from the film sent with this file. On the website, the traffic, crews and light are drawn live in the browser.</p><div class="six">' + ''.join(f'<figure><img src="out/book/film{i}.jpg"><figcaption>{t}</figcaption></figure>' for i, t in enumerate(['The opening, in morning light', 'Down onto the bridge as you scroll', 'The interchange, with ramps being paved', 'Pointing at “Flyovers and viaducts”', 'Late sun through the power lines', 'The road runs on into the evening'])) + '</div><div class="notes"><p>Visitors who have asked their device for less motion will get still pictures with the same words.</p><p>Slower phones will get a lighter version of the scene. Speed on real phones, Safari and Firefox has not been tested yet; that is part of the build.</p></div>')
page('''<h2>What is needed from you</h2><div class="need"><div><h3>1. Choose a theme</h3><p>Theme 1, 2 or 3. You can also mix them, for example “theme 1 with the light of theme 2”.</p></div><div><h3>2. Approve the pages</h3><p>Reply with the numbers you want changed, for example “11: fewer drawings”. If the others are fine, add “approve the rest”.</p></div><div><h3>Then the build starts</h3><p>The full site goes on the review copy first, and you check it there. The live website changes only when you say “publish”.</p></div></div>
<div class="good"><h3>Good to know</h3><ul><li>The landscapes are illustrations. They do not show your projects. Six to ten wide photographs from your sites would lift the projects section more than anything else.</li><li>The contact form still opens the visitor’s own email app. Sending directly needs a form service, which can be added during the build.</li><li>If you choose theme 2 or 3, its remaining pages will be drawn for your approval before the build.</li></ul></div><div class="dusk"></div>''', 'last')

CSS = '''
@page{size:1600px 900px;margin:0}
@font-face{font-family:'Mona Sans';src:url('fonts/mona-sans/files/mona-sans-latin-wdth-normal.woff2') format('woff2-variations');font-weight:200 900;font-stretch:75% 125%}
@font-face{font-family:'Newsreader';src:url('fonts/newsreader/files/newsreader-latin-opsz-normal.woff2') format('woff2-variations');font-weight:200 800}
@font-face{font-family:'Overpass';src:url('fonts/overpass/files/overpass-latin-wght-normal.woff2') format('woff2-variations');font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:400 17px/1.5 'Mona Sans',sans-serif;color:#12241d;width:1600px}
.page{position:relative;width:1600px;height:900px;overflow:hidden;background:#eceee7;padding:52px 64px;break-after:page;page-break-after:always}
.no{position:absolute;right:64px;bottom:20px;font-size:14px;color:#5a6a61}
h1,h2,h3{font-stretch:112%;font-weight:600;letter-spacing:-.024em;line-height:1.06}h2{font-size:42px}h3{font-size:19px;letter-spacing:-.012em;line-height:1.22}
p,li{text-wrap:pretty}ul{list-style:none}img{display:block;width:100%}
.sub{margin-top:10px;font-size:17px;color:#3f5148}
figure{position:relative}figure img{border-radius:3px}figcaption{margin-top:9px;font-size:15px;line-height:1.35;color:#24382f;display:flex;gap:9px;align-items:baseline}
.n{flex:none;display:inline-block;background:#0f3a2b;color:#fff;font-weight:700;font-size:14px;line-height:1;padding:5px 7px 4px;border-radius:3px;min-width:26px;text-align:center}
.cover{padding:0;background:#d3d8cc}.cover .pic{height:600px;background:url(out/book/cover.jpg) center/cover}.cover .strip{position:relative;height:40px;margin-top:-40px;background:url(strip-3.png) 0 0/1600px 40px no-repeat}
.cover .words{padding:42px 64px 0}.cover h1{font-size:82px;letter-spacing:-.03em;white-space:nowrap;margin-left:-4px}.cover .words>div{display:flex;justify-content:space-between;align-items:end;margin-top:26px}.lead{font-size:25px;line-height:1.3;font-weight:600;max-width:760px;letter-spacing:-.012em}.cover .words p:last-child{font-size:17px;color:#3f5148;text-align:right}.cover .no{display:none}
.two{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:26px}.two img{height:448px;object-fit:cover;object-position:top}
.five{display:grid;grid-template-columns:repeat(5,1fr);gap:28px;margin-top:26px}.five p{margin-top:8px;font-size:15.5px;line-height:1.45;color:#3f5148}.five h3{min-height:47px}
.three{display:grid;grid-template-columns:repeat(3,1fr);gap:32px;margin-top:28px}.three img{border-radius:3px}.three h3{font-size:24px;margin-top:18px;display:flex;align-items:center;gap:12px}.three em{font-style:normal;background:#00613a;color:#fff;font-size:14px;letter-spacing:0;font-stretch:100%;padding:5px 9px;border-radius:3px;line-height:1}
.three p{margin-top:9px;font-size:16.5px;line-height:1.45;color:#24382f;min-height:98px}.three dl{margin-top:14px;font-size:15.5px;line-height:1.4}.three dl div{display:grid;grid-template-columns:128px 1fr;border-top:1px solid #12241d3d;padding:9px 0;min-height:42px}.three dt{color:#3f5148}.three dd{font-weight:600}
.open{display:grid;grid-template-columns:316px 1fr;column-gap:48px}.open .side p{margin-top:18px;font-size:17px;line-height:1.5;color:#24382f}.open h2{font-size:40px;line-height:1.08}.open .side h3{margin-top:24px}.why li{border-top:1px solid #12241d3d;padding:8px 0;font-size:15.5px;line-height:1.4;margin-top:0}.why{margin-top:10px}
.big{align-self:start;margin-top:4px}.big img{border-radius:4px}
.spec{margin-top:26px;white-space:nowrap}.open .spec p{margin-top:8px;font-size:15px;color:#3f5148;white-space:normal}
.sw{display:flex;gap:7px;margin-top:22px}.sw li{flex:1;font-size:12.5px;line-height:1.25}.sw i{display:block;height:52px;border-radius:3px;margin-bottom:7px;box-shadow:inset 0 0 0 1px #0000001f}
.more{display:grid;grid-template-columns:600px 1fr;column-gap:56px;padding-top:44px}.left{display:grid;gap:14px;align-content:start}.left img{height:360px;object-fit:cover;object-position:top}
.right{display:grid;grid-template-columns:1fr 1fr;gap:28px;align-content:start}.right img{height:760px;width:auto;border-radius:10px;box-shadow:0 0 0 1px #12241d2e}
.over{display:grid;grid-template-columns:repeat(5,278px);gap:20.5px;margin-top:18px;align-items:start}.col{position:relative}.col .n{position:absolute;left:-17px;box-shadow:0 0 0 2px #eceee7}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:36px;align-items:start}.pair>figure>img{max-height:738px;object-fit:contain;object-position:left top}.plain{padding-top:48px}
.quad{display:grid;grid-template-columns:repeat(2,622px);gap:12px 36px;justify-content:center}.aside{padding:26px 10px 0 0}.aside h3{font-size:26px}.aside p{margin-top:14px;font-size:18px;max-width:520px}
.tri{grid-template-columns:860px 1fr}.stack{display:grid;gap:16px}.stack img{width:100%}
.ph{display:grid;grid-template-columns:repeat(8,1fr);gap:16px;margin-top:20px;align-items:start}.ph img{border-radius:3px;box-shadow:0 0 0 1px #12241d24}.ph.up{margin-top:0;grid-template-columns:repeat(6,1fr);gap:18px}
.scr{display:grid;grid-template-columns:repeat(4,342px);gap:34.6px}.scr img{border-radius:10px;box-shadow:0 0 0 1px #12241d2e}
.six{display:grid;grid-template-columns:repeat(3,1fr);gap:16px 28px;margin-top:20px}.six figcaption{margin-top:7px}.notes{display:grid;grid-template-columns:1fr 1fr;gap:28px;margin-top:14px;font-size:15.5px;line-height:1.45;color:#3f5148}
.last .no{color:#fff}.dusk{position:absolute;left:0;right:0;bottom:0;height:270px;background:url(out/book/dusk.jpg) center 62%/cover}
.need{display:grid;grid-template-columns:repeat(3,1fr);gap:40px;margin-top:30px}.need>div{border-top:4px solid #0f3a2b;padding-top:18px}.need h3{font-size:30px}.need p{margin-top:12px;font-size:19px;line-height:1.48;color:#24382f}
.good{margin-top:36px;background:#d3d8cc;border-radius:4px;padding:24px 32px 26px}.good h3{font-size:23px}.good ul{display:grid;grid-template-columns:repeat(3,1fr);gap:40px;margin-top:14px}.good li{font-size:16.5px;line-height:1.5;color:#24382f}
'''
open(D + '/book.html', 'w').write('<!doctype html><html lang="en-IN"><meta charset="utf-8"><title>SKS Infra website designs</title><style>' + CSS + '</style><body>' + ''.join(pages) + '</body></html>')
print(len(pages), 'pages')
