# page.py   writes index.html of the prototype from the approved text
import html, os, re
H = os.path.dirname(os.path.abspath(__file__)); e = html.escape
SECTORS = [
 ('Expressways', 'Greenfield, access-controlled corridors engineered for speed, safety and decades of traffic.', ['Greenfield alignments', 'Multi-lane carriageways', 'Interchanges and structures']),
 ('Highways', 'National and state highways, bypasses and ring roads that carry traffic through and around growing cities.', ['Two-lane with paved shoulders to four-lane', 'Bypasses and ring roads', 'Widening and upgradation']),
 ('Bridges & Flyovers', 'The structures that lift an alignment over rivers, railways and junctions.', ['Major and minor bridges', 'Flyovers and viaducts', 'Vehicular underpasses']),
 ('Railways', 'Overhead electrification and traction power that let trains run faster and heavier.', ['25 kV and 2×25 kV overhead equipment', 'Traction upgrades for higher speeds', 'Electrification of new and doubled lines']),
 ('Water', 'Networks that carry water to where it is needed, and take it safely away.', ['Water supply networks', 'Pipelines and distribution', 'Stormwater drainage']),
 ('Transmission', 'Power networks strengthened from the substation to the last service line.', ['HT and LT network infrastructure', 'Loss-reduction programmes', 'Transmission and distribution lines']),
 ('Integrated Infrastructure', 'Industrial corridors and townships where roads, drainage, utilities and power arrive as one programme.', ['Industrial corridors', 'Internal roads and drainage', 'Utilities and power']),
]
PROMISES = [
 ('Engineering first', 'Design, planning and method are settled before the first machine moves, so what gets built is what was promised.'),
 ('One accountable team', 'Civil, structural, electrical and systems work run to a single programme, with nothing lost at the hand-offs.'),
 ('Built to be relied on', 'Public infrastructure is judged over decades. We build, test and hand over with that horizon in mind.'),
]
PROJECTS = [
 ('amritsar', 'Amritsar Bypass', 'Four-lane greenfield bypass with upgradation of the Amritsar–Khemkaran road (NH-354), under Bharatmala Pariyojana.', [('Client', 'NHAI'), ('State', 'Punjab'), ('Contract', 'EPC')]),
 ('raebareli', 'Raebareli Ring Road, Phase II', 'A four-lane ring road taking through traffic around Raebareli city.', [('Client', 'MoRTH'), ('State', 'Uttar Pradesh'), ('Contract', 'HAM')]),
 ('jhansi', 'Defence Industrial Corridor, Jhansi', 'Internal road network and drainage for the General Bipin Rawat Defence Industrial Corridor.', [('Client', 'UPEIDA'), ('State', 'Uttar Pradesh'), ('Scope', 'Roads and drainage')]),
 ('rdss', 'RDSS network strengthening', 'HT and LT infrastructure loss-reduction works across Tarn Taran, Kapurthala, Sri Muktsar Sahib and Fazilka.', [('Client', 'PSPCL'), ('State', 'Punjab'), ('Scope', 'HT and LT networks')]),
 ('bhind', 'Bhind Bypass, NH-552 Extension', 'Ater realignment and Bhind bypass, built two-lane with paved shoulders.', [('Client', 'MoRTH'), ('State', 'Madhya Pradesh'), ('Contract', 'EPC')]),
]
STATES = [(1, 'Uttar Pradesh', 10), (2, 'Punjab', 4), (3, 'Madhya Pradesh', 4), (7, 'Maharashtra', 4), (6, 'Gujarat', 3), (4, 'Haryana', 2), (8, 'Bihar', 2), (5, 'Rajasthan', 1), (9, 'West Bengal', 1), (10, 'Odisha', 1)]
CLIENTS = [('nhai', 'National Highways Authority of India'), ('morth', 'Ministry of Road Transport & Highways'), ('indian-railways', 'Indian Railways'), ('rvnl', 'Rail Vikas Nigam Limited'), ('ircon', 'Ircon International Limited'), ('upeida', 'Uttar Pradesh Expressways Industrial Development Authority'), ('pspcl', 'Punjab State Power Corporation Limited'), (None, 'State Public Works Departments')]
MODELS = [
 ('epc', 'EPC', 'Engineering, Procurement & Construction', ['SKS', 'Authority', 'SKS', 'Maintenance period'], 'A finished asset for a fixed price.', 'One lump-sum contract for the complete facility. We carry design, procurement and construction, and hand over infrastructure that is ready to open, then stand behind it through the maintenance period.', 'Design, procurement, construction, maintenance period'),
 ('ham', 'HAM', 'Hybrid Annuity Model', ['SKS', 'Shared', 'SKS', 'SKS'], 'Shared funding. Long-term accountability.', 'A public-private partnership in which construction is part-funded by the authority and part by us. We then operate and maintain the road through the concession and are paid in annuities, so quality is our long-term interest too.', 'Design, part-finance, construction, operation and maintenance'),
 ('bot', 'BOT', 'Build, Operate, Transfer', ['SKS', 'SKS', 'SKS', 'SKS'], 'We finance it, build it, run it and hand it back.', 'We raise the capital, build the asset and operate it across the concession period before transferring it to the authority in the condition the agreement requires.', 'Design, finance, construction, operation and maintenance, transfer'),
 ('item', 'Item-rate', 'Measured works at unit rates', ['Authority', 'Authority', 'SKS', 'Authority'], "The authority's design, executed precisely.", "Works measured and paid at agreed unit rates against the client's drawings and bill of quantities. For projects where the scope is defined and disciplined execution is what matters.", "Construction to the authority's design"),
]
DOORS = [
 ('Government and public clients', 'Bid evaluation runs on facts. Ask for our experience certificates, technical capability statements and project references.', 'Request credentials', 'Credentials%20request'),
 ('Joint venture and consortium partners', 'We partner on large and specialised bids across roads, rail and power, and we bring execution strength to the table.', 'Propose a partnership', 'Partnership%20enquiry'),
 ('Investors and lenders', 'Annuity and concession projects reward disciplined delivery and clear reporting. Speak to us about our pipeline.', 'Start a conversation', 'Investor%20and%20lender%20enquiry'),
 ('Engineers and site leaders', 'If you want your work to be measured in kilometres opened and corridors energised, we would like to hear from you.', 'Send your CV', 'Careers'),
]
STATEMENT = 'We are an infrastructure company built on one conviction: every project is a promise to the people it will serve.'
words = ' '.join(f'<span>{e(w)}</span>' + ('<br class="wide">' if w in ('infrastructure', 'conviction:', 'promise') else '') for w in STATEMENT.split())
q = lambda s: e(s).replace('&#x27;', '’')
nb = lambda s: re.sub(r'(\w+-\w+)', r'<span class="nb">\1</span>', s)       # a hyphenated word stays on one line
LINK = [('company', 'Company'), ('sectors', 'Sectors'), ('projects', 'Projects'), ('presence', 'Presence'), ('delivery', 'Delivery')]
nav = ''.join(f'<a href="#{a}">{b}</a>' for a, b in LINK)
says = ''.join(f'<h3 class="say say--name" data-ch="p{i}" data-tone="{t}">{e(n)}</h3>' for i, ((n, _), t) in enumerate(zip(PROMISES, ['cream', 'ink', 'cream']))) + ''.join(f'<h2 class="say say--name" data-ch="s{i}" data-tone="{t}">{e(n)}</h2>' for i, ((n, _, _), t) in enumerate(zip(SECTORS, ['ink', 'ink', 'ink', 'ink', 'ink', 'ink', 'cream'])))
build = f'''<div class="cut cut--build" data-cut="company">
        <div class="track" role="slider" tabindex="0" aria-label="Build the bridge" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i class="track__done"></i><b class="track__grip"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4 12l5 5M15 7l5 5-5 5"/></svg></b><em class="track__hint">Drag to build the bridge</em></div>
        <ul class="index index--3">{''.join(f'<li><button data-go="p{i}">{e(n)}</button></li>' for i, (n, _) in enumerate(PROMISES))}</ul>
        <div class="rows">{''.join(f'<p class="row row--promise" data-row="p{i}">{q(t)}</p>' for i, (_, t) in enumerate(PROMISES))}</div>
        <p class="aside">The bridge is an illustration drawn for this page. It does not show a project of the company.</p>
      </div>'''
sect = f'''<div class="cut cut--sectors" data-cut="sectors">
        <ul class="index index--7">{''.join(f'<li><button data-go="s{i}">{e(n)}</button></li>' for i, (n, _, _) in enumerate(SECTORS))}</ul>
        <div class="rows">{''.join(f"""<div class="row row--sector" data-row="s{i}"><p>{q(t)}</p><ul class="scope">{''.join(f'<li><button data-look="{i}-{j}"><img src="t/{i + 1}-{j + 1}.webp" width="184" height="128" alt=""><span>{nb(e(x))}</span></button></li>' for j, x in enumerate(sc))}</ul></div>""" for i, (_, t, sc) in enumerate(SECTORS))}</div>
      </div>'''
P = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>SKS Infra Projects</title>
<meta name="robots" content="noindex">
<link rel="icon" href="logo-mark.svg" type="image/svg+xml">
<link rel="stylesheet" href="next.css">
</head>
<body class="is-loading">
<a class="skip" href="#projects">Skip to projects</a>
<div class="curtain" aria-hidden="true"><img src="logo-mark-light.svg" alt=""><i></i></div>
<noscript><p class="curtain__note">To see this design, open the file in Chrome, Edge or Safari on a computer or phone.</p></noscript>
<header class="bar" data-tone="ink">
  <a class="bar__logo" href="#top" aria-label="SKS Infra Projects, back to the top"><img class="on-ink" src="logo-lockup.svg" alt="SKS Infra Projects Pvt. Ltd."><img class="on-cream" src="logo-lockup-light.svg" alt=""></a>
  <nav aria-label="Main">{nav}</nav>
  <a class="bar__touch" href="#contact">Get in touch</a>
  <button class="bar__menu" aria-expanded="false" aria-controls="menu">Menu</button>
</header>
<div class="menu" id="menu" hidden><nav aria-label="Menu">{nav}<a href="#partners">Work with us</a><a href="#contact">Get in touch</a></nav></div>
<main>
<section class="stage" id="top" aria-label="SKS Infra Projects">
  <i class="mark" id="company"></i><i class="mark" id="sectors"></i>
  <div class="stage__pin">
    <div class="stage__land"><canvas class="land" aria-hidden="true"></canvas></div>
    <h1 class="say say--hero is-on" data-ch="hero" data-tone="ink">Paving the way<br>for future mobility</h1>
    <div class="statement" data-ch="statement" data-tone="cream">
      <h2>{words}</h2>
      <div class="statement__two"><p>From national expressways to electrified rail corridors, from water networks to power lines, SKS Infra Projects carries that promise from concept to commissioning.</p><p>Headquartered in Agra with a corporate office in Noida, our teams are on site across India’s road, rail and power corridors, working for the authorities that plan the nation’s growth.</p></div>
    </div>
    {says}
    <div class="pane">
      <div class="cut cut--hero is-on" data-cut="hero">
        <p class="lead">We build the infrastructure that moves India forward.</p>
        <p class="cut__text">SKS Infra transforms ambitious visions into enduring assets – engineering progress, connecting communities and powering the future with precision, purpose and scale.</p>
        <p class="cut__do"><a class="btn" href="#sectors">See our sectors</a><a class="btn btn--line" href="#partners">Work with us</a></p>
      </div>
      {build}
      {sect}
    </div>
  </div>
</section>

<section class="shape" id="projects" data-tone="ink" aria-labelledby="projects-title">
  <div class="shape__pin">
    <div class="shape__view" data-slot="models"></div>
    <div class="shape__pins" aria-hidden="true"></div>
    <div class="shape__text">
      <h2 id="projects-title">Taking shape<br> right now.</h2>
      <p class="shape__lead">A cross-section of the work our teams are executing for national and state authorities.</p>
      <ul class="works">{''.join(f"""<li data-work="{k}"{' class="is-on"' if i == 0 else ''}><button aria-expanded="{'true' if i == 0 else 'false'}"><span>{e(n)}</span></button><div class="works__more"><div><p>{e(t)}</p><dl>{''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a, b in m)}</dl></div></div></li>""" for i, (k, n, t, m) in enumerate(PROJECTS))}</ul>
    </div>
    <p class="shape__hint"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 4 0 1 1-4-3.46M16 4.6v4h-4"/></svg>Drag to turn the model</p>
    <p class="shape__note"><span class="wide">Architect’s models, drawn to illustrate each project. Not to scale.</span><span class="slim">Models drawn to illustrate each project. Not to scale.</span></p>
  </div>
</section>

<section class="india" id="presence" data-tone="cream" aria-labelledby="presence-title">
  <canvas class="india__map" aria-hidden="true"></canvas>
  <div class="india__text">
    <h2 id="presence-title">On site across India’s growth corridors.</h2>
    <p>From Punjab to Odisha and Gujarat to West Bengal, our project teams are at work across the north, centre, west and east of the country, coordinated from Agra and Noida.</p>
    <ul class="states">{''.join(f'<li><button data-state="{i}" aria-pressed="false"><span>{n}</span><i>{"<u></u>" * c}</i><b>{c}</b><em class="vh"> {"project" if c == 1 else "projects"}</em></button></li>' for i, n, c in STATES)}</ul>
    <ul class="india__key"><li class="k-office">Office</li><li class="k-route">Project corridor</li><li class="k-site">Project site</li></ul>
    <p class="india__note">Schematic map for representation only; not to scale.</p>
  </div>
  <p class="india__pick" aria-live="polite"><strong></strong><span></span><button type="button">Show all of India</button></p>
</section>

<section class="clients" id="clients" data-tone="ink" aria-labelledby="clients-title">
  <h2 id="clients-title">Trusted by the institutions <br class="wide">that build India.</h2>
  <ul>{''.join(f"""<li><figure><div class="plate">{f'<img src="clients/{k}.png" alt="">' if k else '<b aria-hidden="true">State PWDs</b>'}</div><figcaption>{e(n)}</figcaption></figure></li>""" for k, n in CLIENTS)}</ul>
</section>

<section class="carry" id="delivery" data-tone="ink" aria-labelledby="delivery-title">
  <div class="carry__head"><h2 id="delivery-title">Every contract model. <br class="wide">One standard of delivery.</h2><p>Public infrastructure is procured in different ways. We are structured to deliver under each of them, taking on as much of the asset’s life as the project calls for.</p></div>
  <div class="carry__tabs" role="tablist" aria-label="Contract models">{''.join(f'<button role="tab" id="tab-{k}" aria-controls="panel-{k}" aria-selected="{"true" if i == 0 else "false"}" {"" if i == 0 else "tabindex=-1 "}data-model="{k}"><b>{n}</b><span>{e(f)}</span></button>' for i, (k, n, f, *_) in enumerate(MODELS))}</div>
  <div class="carry__flow"><canvas aria-hidden="true"></canvas><p class="carry__bank carry__bank--us">Carried by SKS</p><p class="carry__bank carry__bank--them">Carried by the authority</p></div>
  <ol class="carry__life">{''.join(f'<li><b>{s}</b><span data-who="{j}">{MODELS[0][3][j]}</span></li>' for j, s in enumerate(['Design', 'Finance', 'Build', 'Operate &amp; maintain']))}</ol>
  <div class="carry__panels">{''.join(f'<div role="tabpanel" id="panel-{k}" aria-labelledby="tab-{k}" data-who="{"|".join(w)}"{"" if i == 0 else " hidden"}><h3>{nb(q(h))}</h3><p>{q(t)}</p><p class="carry__scope"><b>Our scope</b>{q(s)}</p></div>' for i, (k, n, f, w, h, t, s) in enumerate(MODELS))}</div>
</section>

<section class="table" id="partners" data-tone="cream" aria-labelledby="partners-title">
  <div class="table__pin">
    <div class="table__view" data-slot="table"></div>
    <div class="table__say"><h2 id="partners-title">Whichever side <br class="wide">of the table <br class="wide">you sit on.</h2><p>Evaluating a bid, assembling a consortium, financing a concession or planning a career: start here.</p></div>
    <div class="pane pane--table"><div class="cut is-on">
      <ul class="index index--4">{''.join(f'<li><button data-seat="{i}">{e(n)}</button></li>' for i, (n, *_) in enumerate(DOORS))}</ul>
      <div class="rows">{''.join(f'<div class="row row--door{" is-on" if i == 0 else ""}" data-door="{i}"><p>{q(t)}</p><a class="btn" href="mailto:info@sksinfraprojects.com?subject={m}">{c}</a></div>' for i, (_, t, c, m) in enumerate(DOORS))}</div>
    </div></div>
  </div>
</section>

<section class="touch" id="contact" data-tone="ink" aria-labelledby="contact-title">
  <div class="touch__main">
    <h2 id="contact-title">Let’s build what’s next.</h2>
    <p>Have a project, a partnership or a question in mind? Share the details and our team will get back to you.</p>
    <form novalidate>
      <div class="field"><input id="cf-name" name="name" type="text" autocomplete="name" required maxlength="80" placeholder=" "><label for="cf-name">Name</label></div>
      <div class="field"><input id="cf-email" name="email" type="email" autocomplete="email" required maxlength="120" placeholder=" "><label for="cf-email">Email</label></div>
      <div class="field field--area"><textarea id="cf-message" name="message" rows="4" required maxlength="1500" placeholder=" "></textarea><label for="cf-message">Message</label></div>
      <label class="tick"><input type="checkbox" name="consent" required><span>I agree to SKS Infra Projects using the details I have shared to respond to my enquiry, as described in the <a href="https://sksinfraprojects.com/privacy" target="_blank" rel="noopener">privacy policy</a>.</span></label>
      <p class="form__do"><button class="btn btn--ink" type="submit">Send enquiry</button><span role="status"></span></p>
    </form>
  </div>
  <aside class="office"><svg class="office__map" aria-hidden="true"></svg><div data-office="Agra"><h3>Head office</h3><address><b>SKS Infra Projects Pvt. Ltd.</b><br>21, Bagh Farzana, Civil Line,<br>Agra – 282002, Uttar Pradesh, India</address></div><div data-office="Noida"><h3>Corporate office</h3><p>Noida, Uttar Pradesh, India</p></div><h3>Email</h3><p><a href="mailto:info@sksinfraprojects.com">info@sksinfraprojects.com</a></p></aside>
</section>
</main>
<footer class="end" data-tone="cream">
  <div class="end__view" data-slot="evening"></div>
  <p class="end__line">Paving the way for future mobility.</p>
  <div class="pane pane--end">
    <div class="end__brand"><img src="logo-lockup-light.svg" alt="SKS Infra Projects Pvt. Ltd."><p>Expressways, highways, bridges, railways, water and transmission infrastructure, built across India.</p></div>
    <nav aria-label="Sectors"><h2>Sectors</h2>{''.join(f'<a href="#sectors" data-go="s{i}">{e(n)}</a>' for i, (n, *_) in enumerate(SECTORS))}</nav>
    <nav aria-label="Company"><h2>Company</h2><a href="#company">Who we are</a><a href="#projects">Projects</a><a href="#presence">Presence</a><a href="#clients">Clients</a><a href="#delivery">Delivery models</a><a href="#partners">Work with us</a><a href="https://sksinfraprojects.com/privacy">Privacy policy</a></nav>
    <div class="end__touch"><h2>Contact</h2><a href="mailto:info@sksinfraprojects.com">info@sksinfraprojects.com</a><p>Head office: 21, Bagh Farzana, Civil Line, Agra – 282002</p><p>Corporate office: Noida, Uttar Pradesh</p></div>
    <p class="end__legal"><span>© 2026 SKS Infra Projects Pvt. Ltd. All rights reserved.</span><span>Map boundaries: DataMeet India community, <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener">CC BY 4.0</a>.</span><a href="#top">Back to top</a></p>
  </div>
</footer>
<script type="module" src="main.js"></script>
</body>
</html>
'''
open(H + '/index.html', 'w').write(P); print(len(P), 'characters')
