# Design sources (review branch only)

Working files behind the design rounds of December 2026. The first round was a design book with three themes. The second round, `dev/next/`, is a working prototype of the home page: theme 1's landscape with theme 2's colours, typefaces and teal pane.
Nothing here is linked from the website. **Remove this folder before anything goes to `main`**, because the live site serves every file in the repository.

Status: the prototype goes to the owner for approval. The site itself is built after that.

| Folder | What it holds |
| --- | --- |
| `dev/real/` | The landscape engine (WebGL2, plain JavaScript modules, no libraries). `a/` holds the packed ground, tree and sky pictures. |
| `dev/next/` | The prototype. `page.py` writes `index.html` from the approved text; `main.js` runs the page (scroll, camera, pane, input); `maquette.js` draws the project models and the table, which `models.js` and `table.js` describe; `map.js` with `mapdata.js` is the India map; `stream.js` draws who carries what in each contract model; `flat.js` shows still pictures where a computer cannot draw the scenes. `t/` holds the small pictures of the sectors, rendered from the landscape with `thumbs.js` and cut to size with `thumbs.py`. |
| `dev/` | Small tools: local server, still renderer (`shoot.js` with the camera settings in `shots.json`), quick snapshots, contact sheets. `pshot.js` takes stills of the prototype at any scroll position, `play.js` clicks, drags and types its way through the page and reports what failed, `guard.js` tries it without 3D, on a slow computer and with reduced motion, `pace.js` feeds its speed guard made-up frame times. `view.js` looks at the landscape from any place. `film3.js` films the walkthrough with a visible pointer, all of it or only some stretches. `pages2.js` takes a still of every page, `pages2.py` puts them into one numbered PDF. `wk.py` opens the single file in WebKitGTK, a relative of Safari's engine, and `boxed.js` opens it in a sandboxed frame, as a preview panel would. |
| `pages/t1/` | Theme 1 "Daylight". `build.py` writes the home page, privacy policy and not-found page from the approved text. |
| `pages/themes.html` | Themes 2 "Golden hour" and 3 "Road signs". |
| `pages/motion.html`, `film.js` | The motion sample, filmed frame by frame. |
| `pages/book*` | The design book. |
| `pages/stills/` | Rendered pictures used by the pages. |
| `materials/` | How the photographed materials were fetched, baked and packed. |

## Left for the full build

- Visitors without scripts see only a note in the prototype. The site has to show them its text with the still pictures.
- The engine moves into `assets/js/`, the pictures load step by step, and a still is on the screen first.
- Privacy policy, not-found page, sharing picture and icons follow the approved design.
- Credits for Poly Haven, DataMeet and the typefaces.
- Tests on real phones, a Mac, Firefox and computers with ordinary graphics cards.
- The contact form opens the visitor's email app. Sending it directly needs a form service, which is the owner's choice.

## Set it up again

Needs Python 3 with Pillow, NumPy and OpenCV, and Node with Playwright. Blender is only needed for the drill core (`pages/core.py`) and for baking trees (`materials/bake.py`).

```bash
export WORK=/path/to/a/work/folder REPO=/path/to/this/repository
mkdir -p "$WORK" && cp -r "$REPO/design/dev" "$WORK/dev" && cp -r "$REPO/design/pages" "$WORK/design" && cp -r "$REPO/design/materials" "$WORK/assets"
ln -s ../design "$WORK/dev/d" && mkdir -p "$WORK/dev/out" "$WORK/design/out"
python3 "$WORK/dev/serve.py" "$REPO" "$WORK/dev" 8900
```

Then, from `$WORK/design`: `python3 t1/build.py` writes the theme 1 pages, and `http://127.0.0.1:8900/__dev/d/motion.html` shows the motion sample.
The prototype is at `http://127.0.0.1:8900/__dev/next/index.html`. After a change to `page.py`, run `python3 next/page.py` from `$WORK/dev`.
The Node scripts also run without the server. From `$WORK/dev`, once in each shell:

```bash
export SITE="$REPO" NODE_OPTIONS="-r $PWD/disk.js"
```

To put the prototype into one file that opens without a server, run these from `$WORK/dev`:

```bash
python3 packs.py                                              # smaller picture packs, one file for each layer, in out/pack/
for i in 0 1 2 3; do node flats.js $i 4 & done; wait          # the still pictures for computers without 3D
python3 flats.py && python3 next/page.py && python3 pack.py out/prototype.html
```

`pack.py` needs esbuild; set `ESBUILD` to its path. The file is about 10 MB, more than half of it the pictures of the landscape.
From `$WORK/dev`: `node shoot.js shots.json ../design/stills 0 1` renders all stills again. The stills saved here are compressed copies.

## Where the pictures come from

The landscapes are drawn by the engine. They are illustrations and do not show projects of the company.

- Ground, rock, concrete and asphalt photographs, scanned trees and sky photographs: Poly Haven, CC0.
  - Surfaces: aerial_asphalt_01, aerial_beach_01, aerial_grass_rock, aerial_rocks_02, asphalt_02, brown_mud_dry, cliff_side, concrete_floor_worn_001, concrete_wall_006, dirt_aerial_02, farm_soil, forrest_ground_01, gravel_stones, leafy_grass, withered_grass
  - Trees: fir_tree_01, island_tree_01, island_tree_02, jacaranda_tree, searsia_burchellii, searsia_lucida, shrub_04, tree_small_02
  - Skies: the `*_puresky` pictures named in `dev/real/a/sky.json`
- Relief map: Terrain Tiles (Mapzen, on AWS Open Data), zoom 7, x 87 to 98, y 48 to 62. Uses SRTM, GMTED2010 and ETOPO1 data; credit is required on the finished page.
- State outlines: DataMeet India community, CC BY 4.0.
- Typefaces: Mona Sans, Newsreader, Hanken Grotesk and Overpass, SIL Open Font License. The licence is next to each font.
