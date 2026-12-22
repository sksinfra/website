# pages2.py <out.pdf>   puts the stills of out/pg/ into one PDF, a page for each, with a number to refer to
import html, os, subprocess, sys

OUT = os.path.abspath(sys.argv[1])
P = [
    ('h1', 'Opening', 'The curtain lifts, traffic crosses the bridge. As you scroll, the teal panel rises over the picture.'),
    ('h2', 'We are an infrastructure company', 'The sentence lights up word by word while a bridge draws itself in light.'),
    ('b1', 'Engineering first', 'Drag the round handle and the bridge is built in front of you.'),
    ('b2', 'One accountable team', 'Halfway along, the deck grows out from all three towers.'),
    ('b3', 'Built to be relied on', 'At the end the bridge is open and lit, with traffic on it.'),
    ('s1', 'Expressways', 'Scroll or use the tabs: the camera flies on to the next sector.'),
    ('s2', 'Highways', 'Point at one of the three small pictures and the camera goes there.'),
    ('s3', 'Bridges & Flyovers', 'A deck being launched over the river.'),
    ('s4', 'Railways', 'A train passes under the wires.'),
    ('s5', 'Water', 'Treatment tanks, and a pipeline beside the road.'),
    ('s6', 'Transmission', 'The line crosses the valley at the end of the day.'),
    ('s7', 'Integrated Infrastructure', 'The industrial corridor at dusk, with its lights coming on.'),
    ('m1', 'Projects: Amritsar Bypass', 'Each model puts itself together. Drag to turn it.'),
    ('m2', 'Projects: Raebareli Ring Road, Phase II', 'The second half closes the circle.'),
    ('m3', 'Projects: Defence Industrial Corridor, Jhansi', 'Open drains run beside every road.'),
    ('m4', 'Projects: RDSS network strengthening', 'The high line comes into the substation, poles carry on to the villages.'),
    ('m5', 'Projects: Bhind Bypass, NH-552 Extension', 'The new line runs straight through the ravines where the old road wound.'),
    ('i1', 'India map', 'Routes draw themselves in. Point at a state, or at a bar in the list.'),
    ('i2', 'India map, one state chosen', 'Click a state or its row: it lifts off the map and shows its routes and sites.'),
    ('c1', 'Clients', 'The plates rise under the pointer like keys under a hand.'),
    ('d-epc', 'Delivery models: EPC', 'The strands show who carries each stage: SKS above, the authority below.'),
    ('d-ham', 'Delivery models: HAM', 'Choose another contract and the strands move over.'),
    ('d-bot', 'Delivery models: BOT', 'Everything is carried by SKS until the asset is handed back.'),
    ('d-item', 'Delivery models: Item-rate', 'SKS builds, the authority carries the rest.'),
    ('w0', 'Whichever side of the table you sit on', 'The table seen from the door. Scroll to walk round it.'),
    ('w1', 'Government and public clients', 'A bid folder, bound volumes and a stamp.'),
    ('w2', 'Joint venture and consortium partners', 'Two sets of drawings laid over each other, and two cups.'),
    ('w3', 'Investors and lenders', 'A ledger, and the same payment year after year.'),
    ('w4', 'Engineers and site leaders', 'A helmet, rolled drawings, a level and a tape.'),
    ('t1', 'Contact', 'Point at an address and its pin lights up on the map.'),
    ('z1', 'End of the page', 'The road from the opening in the evening, with moving traffic.'),
]
PH = [('ph-1', 'Opening'), ('ph-2', 'We are an infrastructure company'), ('ph-3', 'The bridge, built by your finger'), ('ph-4', 'Sectors'), ('ph-5', 'Projects'), ('ph-6', 'India map'), ('ph-7', 'Delivery models'), ('ph-8', 'Whichever side of the table you sit on')]
phones = [n for n, _ in PH]
D = os.path.abspath('out/pg')
missing = [n for n in [p[0] for p in P] + phones if not os.path.exists(f'{D}/{n}.jpg')]
assert not missing, missing
css = '''@font-face{font-family:N;src:url(file://%(f)s/newsreader/files/newsreader-latin-opsz-normal.woff2);font-weight:200 800}@font-face{font-family:H;src:url(file://%(f)s/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2);font-weight:100 900}
@page{size:1440px 990px;margin:0}*{box-sizing:border-box;margin:0;padding:0}body{font:400 19px/1.4 H;color:#1a2a30;-webkit-print-color-adjust:exact}
section{width:1440px;height:990px;break-after:page;background:#efdfc3;position:relative;overflow:hidden}section:last-child{break-after:auto}section>img{display:block;width:1440px;height:900px}
footer{position:absolute;left:60px;right:60px;bottom:0;height:90px;display:grid;grid-template-columns:64px auto 1fr;align-items:center;gap:0}footer b{font:430 34px/1 N;color:#b8680f}footer strong{font:430 28px/1.1 N;letter-spacing:-.01em}footer p{text-align:right;color:#54503f;padding-left:60px}
.ph{padding:64px 60px 0}.ph h2{font:430 74px/1 N;letter-spacing:-.024em}.ph>p{position:absolute;right:60px;top:84px;width:560px;font-size:21px;color:#54503f}.ph div{display:grid;grid-template-columns:repeat(4,310px);justify-content:space-between;margin-top:62px}.ph figure img{width:310px;display:block;border-radius:14px;box-shadow:0 9px 0 #d5bf98}.ph figcaption{margin-top:28px;font:430 24px/1.15 N;letter-spacing:-.01em}''' % {'f': os.path.abspath('d/fonts')}
s = ''.join(f'<section><img src="file://{D}/{n}.jpg"><footer><b>{i}</b><strong>{html.escape(t)}</strong><p>{html.escape(d)}</p></footer></section>' for i, (n, t, d) in enumerate(P, 1))
for k, t in ((0, 'The same pages with a layout of their own. What a mouse drags, a finger drags.'), (4, 'The sizes follow the screen, also while the browser’s own bars are showing.')):
    s += f'<section class="ph"><h2>On a phone</h2><p>{t}</p><div>' + ''.join(f'<figure><img src="file://{D}/{n}.jpg"><figcaption>{html.escape(c)}</figcaption></figure>' for n, c in PH[k:k + 4]) + f'</div><footer><b>{len(P) + 1 + k // 4}</b><strong>Phone</strong><p>Checked in a simulated phone, not yet on real ones.</p></footer></section>'
open('out/pages2.html', 'w').write(f'<!doctype html><meta charset="utf-8"><title>SKS Infra Projects: home page, page by page</title><style>{css}</style>{s}')
js = "const {chromium}=require('playwright');(async()=>{const b=await chromium.launch(),p=await b.newPage();await p.goto('file://'+process.argv[1]);await p.evaluate(()=>document.fonts.ready);await p.pdf({path:process.argv[2],width:'1440px',height:'990px',printBackground:true,preferCSSPageSize:true});await b.close()})()"
subprocess.run(['node', '-e', js, os.path.abspath('out/pages2.html'), OUT], check=True)
print(OUT, len(P) + 2, 'pages', round(os.path.getsize(OUT) / 1e6, 1), 'MB')
