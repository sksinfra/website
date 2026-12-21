# SKS Infra Projects website

Source for https://sksinfraprojects.com, hosted on GitHub Pages (served from the `main` branch, custom domain set in `CNAME`).

It is a plain static site: no build step, no framework, no third-party scripts. Edit a file, commit to `main`, and GitHub Pages publishes it within a minute or two.

## What is here

| Path | What it is |
| --- | --- |
| `index.html` | The landing page: all copy lives here. |
| `privacy.html` | The privacy policy, published at `/privacy`. |
| `404.html` | Shown for any address that does not exist. |
| `design.md` | The design system in one page: what the look is built from, and whose tools it uses. |
| `assets/css/main.css` | The one stylesheet for all three pages (colours, type, layout). |
| `assets/js/main.js` | Page behaviour: the menu, the hero drawing, the states list and map, the contact form. |
| `assets/js/hairline/` | The hero drawing: `pave.js` is the highway figure, `kernel.js` is the Hairline drawing engine (unchanged, MIT, see `LICENSE.txt` there). |
| `assets/js/presence.js` | The India map: **project sites and corridors are listed here**. |
| `assets/js/map-data.js` | Generated map geometry. Do not edit by hand. |
| `assets/img/` | Logo files, favicons, social share image. |
| `assets/img/clients/` | Logos of the authorities shown in the Clients section. |
| `assets/fonts/` | Chakra Petch, IBM Plex Sans and IBM Plex Mono (SIL Open Font License, see `LICENSE.txt` there). |
| `assets/media/` | Empty for now: photographs and video go here. |

## Preview on your own computer

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. (Opening `index.html` directly from the file system will not load the scripts; it needs a local server.)

The privacy policy is at http://localhost:8000/privacy.html in this preview. The short address `/privacy`, which the links on the site use, only works on the live site.

## Common edits

### Text

All wording is in `index.html`, in page order: the hero, Projects in progress, Who we are, What we build, Where we work, Who we work for, How we deliver, Work with us, Get in touch.

### Contact details

The Contact section shows the Agra head office, the Noida corporate office and the email address `info@sksinfraprojects.com`. To add a phone number, copy one `<div>…</div>` block inside `offices` in `index.html` and change the heading and text. The same details appear in the footer and in the first `application/ld+json` block near the top of the file (which search engines read), so update all three together. The second, shorter block gives the name Google shows for the site in its results; it should always match the page title. To change the email address, find and replace it throughout `index.html`.

### Contact form

The site has no server of its own, so the form cannot store or send messages by itself. As shipped, pressing **Send enquiry** checks the fields and then opens the visitor's own email app with the message already written and addressed to `info@sksinfraprojects.com`; the visitor presses send there.

To have enquiries delivered directly, without the visitor's email app, sign up with a form-handling service (for example Web3Forms or Formspree), and put the address it gives you in the form's `data-endpoint` attribute in `index.html`:

```html
<form class="form" data-contact-form data-endpoint="https://example-form-service.com/your-form-id" …>
```

The form then posts the name, email, message and consent fields to that address and shows a thank-you message on the page. Leave `data-endpoint` empty to go back to the email-app behaviour.

### Privacy policy

`privacy.html` is the privacy policy. On the live site it answers at https://sksinfraprojects.com/privacy (GitHub Pages serves the file without the `.html`). The footer of the home page links to it, and so does the consent line under the contact form. Keep the file name: the `/privacy` address is the one given to LinkedIn for the company's developer application.

- **Wording:** edit the text in `privacy.html`. When a change alters what the policy means, also change the effective date shown under the title.
- **Grievance Officer:** the name and designation are in section 11 of the policy.
- **Keep it true:** the policy says the site uses no analytics, advertising or tracking cookies, that enquiries are kept for up to 2 years and CVs for up to 12 months, and that a grievance is resolved within one month. If any of that changes (for example, if an analytics tool is added to the site), change the policy at the same time.

The page needs no script, and prints or saves as a PDF as a plain document.

### After changing the stylesheet

Browsers keep a copy of `assets/css/main.css` for a while after a visit. If the file changes and the pages still point at the same address, someone who visited recently can be shown a new page drawn with the old styles, which looks broken.

So whenever `main.css` changes, also change the date after `?v=` in the stylesheet line near the top of **all three** pages (`index.html`, `privacy.html` and `404.html`):

```html
<link rel="stylesheet" href="assets/css/main.css?v=2026-12-21">
```

Use the day's date, and add a letter for a second change on the same day (`2026-12-21b`). The new address makes every browser fetch the new file together with the new page.

### Client logos

Each tile in the Clients section is one `<li>` with an image from `assets/img/clients/`. To replace a logo, save the new file over the old one (same name) and update the `width` and `height` on its `<img>` so that it sits comfortably beside the others (roughly 110 to 200 wide and 40 to 76 tall). Vector (SVG) or large PNG files give the sharpest result. The logos belong to their respective organisations; check that you have their consent to display them.

### The hero drawing

The blue plate at the top of the home page (and on the not-found page) is a line drawing of a highway being laid bay by bay. It follows the pointer: the bays behind it lie in place, the green one is being set down, the ones ahead hang over their footprints. It is drawn by `assets/js/hairline/pave.js` on the Hairline engine and is never captioned as a project.

When a photograph of the company's own work is available, it can take the plate's place: save it as `assets/media/hero.jpg` (landscape, about 2600 x 1000 pixels) and replace the `<div class="plate__stage" …></div>` line inside the hero's `<figure>` in `index.html` with:

```html
<img src="assets/media/hero.jpg" alt="Describe what the photograph shows" style="width:100%;height:100%;object-fit:cover">
```

### Adding a project to the register

Projects in progress is a list. Copy one `<li class="register__row">…</li>` block in `index.html` and change the name, the line under it and the four details (sector, client, location, model or scope).

### Updating the map and the project counts

The number of projects beside each state is plain text in the Presence section of `index.html`; change it there.

The marks on the map are listed in `assets/js/presence.js`, with no names: a single-site project is a row in `SITES` (latitude, longitude, state) and a corridor project is a row in `CORRIDORS` (the states it runs through, then its points). A state that is not yet one of the ten needs the map geometry to be regenerated.

### Logo

`assets/img/logo-mark.svg` and `logo-lockup.svg` were traced from the supplied JPEG. If the original vector artwork (AI, EPS, CDR, PDF or SVG) is available, replace these files with exports from it, keeping the same file names. The `-light` versions are for dark backgrounds.

The browser-tab icon is separate and lives at the top level of the site: `favicon-32x32.png` and `favicon-192x192.png` (the two files the pages link to), `favicon.ico` (for anything that asks for that address directly) and `apple-touch-icon.png` (used when someone adds the site to a phone home screen). They show the whole SKS logo, in its own colours, on a white tile. Keep them as ordinary PNG files: Safari does not accept a vector (SVG) tab icon. Browsers, Safari especially, remember tab icons for a long time, so a replacement can take a while to appear for people who have visited before.

## Notes

- **Accessibility:** the pages respect the "reduce motion" system setting (the hero drawing holds still), work with a keyboard, and read correctly with scripts switched off.
- **Performance:** nothing is loaded from other websites.
- **Design:** see `design.md` for the system and the credits of the tools it was made with.
- **Map:** boundary data is from the DataMeet India community (CC BY 4.0) and follows the Survey of India depiction. The map is schematic and not to scale.
