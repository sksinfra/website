/*
 * SKS Infra Projects: the pages' script.
 *
 * Everything here is an enhancement. Without it the pages still read in full:
 * the menu is a plain list of links, the states are a plain list, the contact
 * form opens the visitor's email app through its own action.
 *
 *   initNav       the Menu button on narrow screens
 *   initFigures   the drawn figure in the hero (and on the not-found page)
 *   initPresence  the states list and the map of project sites
 *   initContact   checks the contact form and sends it
 */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

/* ------------------------------------------------------------------ */
/* Menu                                                                */
/* ------------------------------------------------------------------ */
function initNav() {
  const toggle = $('.nav__toggle'), menu = $('#menu');
  if (!toggle || !menu) return;
  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
  const set = (open) => {
    menu.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.addEventListener('click', () => set(!isOpen()));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) { set(false); toggle.focus(); }
  });
  /* the wide layout has no menu: close it when the window grows into it */
  matchMedia('(min-width: 64.01rem)').addEventListener('change', (e) => { if (e.matches) set(false); });
}

/* ------------------------------------------------------------------ */
/* Figures                                                             */
/* ------------------------------------------------------------------ */
/*
 * A figure is a small line drawing that answers the pointer. The engine is
 * Hairline (assets/js/hairline/kernel.js, loaded by the page before this file);
 * each figure is one file in assets/js/hairline/ that ends by calling
 * hairline({ name, means, mount, ... }). An element with data-figure="name"
 * is where that figure is drawn.
 */
function initFigures() {
  const stages = $$('[data-figure]');
  const HL = window.HL;
  if (!stages.length || !HL) return;
  HL.inject(document);

  window.hairline = (figure) => {
    for (const stage of stages) if (stage.dataset.figure === figure.name) draw(stage, figure);
  };

  function draw(stage, figure) {
    stage.setAttribute('data-hairline', figure.name);
    stage.setAttribute('role', 'img');
    stage.setAttribute('aria-label', figure.means);
    const svg = HL.mk('svg', { viewBox: '0 0 400 320', 'aria-hidden': 'true' }, stage);
    /* the figure reports its state here; the page does not show it */
    const read = { textContent: '' };
    figure.mount({ stage, svg, read }, figure.range[1]);
    stage.classList.add('is-ready');

    /* Once, the first time it is seen, an unseen pointer walks the figure through what it does.
       A real pointer ends the walk at once, and so does a visitor who asks for less motion. */
    if (reduceMotion.matches || !figure.tour) return;
    let lap = null;
    const end = () => {
      if (lap) { lap.stop(); lap = null; }
      stage.removeEventListener('pointermove', end);
      stage.removeEventListener('pointerdown', end);
    };
    stage.addEventListener('pointermove', end);
    stage.addEventListener('pointerdown', end);
    lap = HL.tour(stage, figure.tour, (i) => { if (figure.tour[i] === null) end(); });
  }

  /* A plate crops its figure, and how wide the figure must be drawn depends on the plate's height,
     which only the layout knows. The stylesheet reads it from --plate-h. */
  if ('ResizeObserver' in window) {
    const watch = new ResizeObserver((entries) => {
      for (const entry of entries) entry.target.style.setProperty('--plate-h', `${Math.round(entry.contentRect.height)}px`);
    });
    for (const plate of $$('.plate')) watch.observe(plate);
  }

  for (const name of new Set(stages.map((stage) => stage.dataset.figure))) {
    import(`./hairline/${name}.js`).catch(() => { /* the page stands without its drawing */ });
  }
}

/* ------------------------------------------------------------------ */
/* Where we work                                                       */
/* ------------------------------------------------------------------ */
function initPresence() {
  const root = $('[data-map]'), list = $('[data-states]');
  if (!root || !list) return;

  /* each row of the list becomes a button that picks its state out on the map */
  const buttons = $$('li[data-state]', list).map((li) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.state = li.dataset.state;
    button.setAttribute('aria-pressed', 'false');
    button.append(...li.childNodes);
    li.removeAttribute('data-state');
    li.append(button);
    return button;
  });

  let api = null, pinned = 0, shown = 0;
  const show = (i) => {
    shown = i;
    if (api) api.setActive(i);
    for (const b of buttons) b.classList.toggle('is-active', Number(b.dataset.state) === i);
  };
  for (const button of buttons) {
    const i = Number(button.dataset.state);
    button.addEventListener('pointerenter', () => show(i));
    button.addEventListener('pointerleave', () => show(pinned));
    button.addEventListener('focus', () => show(i));
    button.addEventListener('blur', () => show(pinned));
    button.addEventListener('click', () => {
      pinned = pinned === i ? 0 : i;
      for (const b of buttons) b.setAttribute('aria-pressed', String(Number(b.dataset.state) === pinned));
      show(pinned);
    });
  }

  /* the map and its outline data are a separate, small download */
  import('./presence.js').then(({ mountMap }) => {
    api = mountMap(root);
    api.setActive(shown);
  }).catch(() => { /* the list of states stands without its map */ });
}

/* ------------------------------------------------------------------ */
/* Contact form                                                        */
/* ------------------------------------------------------------------ */
function initContact() {
  const form = $('[data-contact-form]');
  if (!form) return;
  form.noValidate = true;
  const status = $('.form__status', form), button = $('button[type="submit"]', form);
  const controls = $$('input, textarea', form);
  const to = form.dataset.to;

  function check(el) {
    const ok = el.checkValidity();
    const err = document.getElementById(`${el.id}-err`);
    el.setAttribute('aria-invalid', String(!ok));
    if (err) { err.hidden = ok; err.textContent = ok ? '' : el.dataset.error; }
    return ok;
  }
  for (const el of controls) {
    el.addEventListener('blur', () => { if (el.value.trim() || el.getAttribute('aria-invalid') === 'true') check(el); });
    el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') check(el); });
    el.addEventListener('change', () => { if (el.type === 'checkbox') check(el); });
  }

  const say = (text, tone) => {
    status.textContent = text;
    if (tone) status.dataset.tone = tone; else delete status.dataset.tone;
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bad = controls.filter((el) => !check(el));
    if (bad.length) { say('Please complete the highlighted fields.', 'error'); bad[0].focus(); return; }

    const data = new FormData(form);
    const name = String(data.get('name')).trim(), email = String(data.get('email')).trim(), message = String(data.get('message')).trim();
    const endpoint = form.dataset.endpoint;

    /* no form service set up: hand the message to the visitor's email app */
    if (!endpoint) {
      const subject = `Website enquiry from ${name}`;
      const body = `${message}\n\n${name}\n${email}`;
      window.location.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      say(`Your email app should now be open with the message ready to send. If nothing opened, write to us at ${to}.`, 'ok');
      return;
    }

    button.disabled = true;
    say('Sending…');
    try {
      const res = await fetch(endpoint, { method: 'POST', headers: { Accept: 'application/json' }, body: data });
      if (!res.ok) throw new Error(`Form service answered ${res.status}`);
      form.reset();
      say('Thank you. Your enquiry has been sent and our team will be in touch.', 'ok');
    } catch {
      say(`Sorry, that did not go through. Please email us at ${to}.`, 'error');
    } finally {
      button.disabled = false;
    }
  });
}

initNav();
initFigures();
initPresence();
initContact();
