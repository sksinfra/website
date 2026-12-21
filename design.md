# Design system

The site is drawn as an engineer's drawing set: a white sheet, the logo's blue as the ink, and drawings printed as blueprints.

## What it is built from

- **Sheet and ink.** One near-white ground, one ink (the logo's blue, `#004F8F`), one muted tone of it. No gradients, shadows or rounded corners.
- **The green mark.** The logo's green is used for one thing only: the stretch being built. In the hero it is the bay being set down, on the map it marks every project, in "How we deliver" it marks the company's share of each contract model.
- **Type.** Chakra Petch 600 in capitals for the page title and section headings; IBM Plex Sans 400 and 500 for everything else; IBM Plex Mono 500 only for real numbers.
- **Lines, not cards.** Sections are parted by 1px rules; tables are drawing registers; the contact form is a title block; a figure carries a double keyline.
- **Blueprint plates and bands.** The drawings (the hero figure, the map) and the footer are printed white on the blue. Everything inside them takes its colours from the same tokens.
- **Motion.** Only the hero drawing moves, and only in answer to the pointer (once by itself when first seen). It holds still when the visitor asks for reduced motion.
- **Spacing.** A 4px grid: 2, 4, 8, 12, 16, 24, 40, 64, 96, 144.

All of it lives as tokens at the top of `assets/css/main.css`.

## Tools and credits

- **Hallmark** (MIT, github.com/nutlope/hallmark): the page structure, the Blueprint theme and the checks every page was run through.
- **Unslop** by Damir Sokolovsky, @heydamir (CC BY 4.0, github.com/heydamir/unslop): the audit of the earlier design and the clean-up passes (spacing, colour, copy, type, motion).
- **Hairline** by Lucas Marques (MIT, github.com/lucasmarkes/hairline): the engine and the rules behind the hero drawing. `assets/js/hairline/kernel.js` is its engine, unchanged.
- **Astryx** design system by Meta (MIT): used as a reference for form fields, focus states and lists. None of its code is in the site.
