# Sørensen lab website

Static site for soerensenlab.com, served by GitHub Pages from the `main` branch (custom domain in `CNAME`).
`README.md` has the full file layout, how to preview the site, and steps for common changes.

- GitHub Pages runs Jekyll with the settings in `_config.yml` on every push to `main`. The pages in the
  root (`index.html`, `research.html`, `virtual-lab.html`, `about.html`) hold only their front matter and
  their own content. Their file names are their web addresses.
- `_layouts/base.html` is the `<head>` of every page. `_layouts/page.html` adds the header, the title and
  the footer from `_includes/`, and is the layout of every page but the landing page, which uses `base` alone.
  The contact block of About us shows what is filled in in `_data/contact.yml`, and nothing while that is empty.
- The menu is `_data/navigation.yml`. An entry with `landing_only: true`, such as the 3D cell, stands on the
  landing page alone.
- What the owner wants (25 December 2026): landing page, Research, Virtual lab and About us as separate pages. The
  landing page shows no text but "Sørensen lab"; a click brings the menu, with the 3D cell in it. Nothing to drag.
- Styles are classes in `assets/css/site.css`, not inline, one file for every page. Its fonts, colours and base
  also serve the tools under `virtual-lab/`; the rest is meant for the pages, so a tool must not use its class names.
- Browsers keep files for ten minutes. The pages ask for `site.css` and `landing.js` with a number that is new with every
  publication; the tools ask for `site.css?v=2`. After a change of `site.css` that the tools need, raise that number in
  their sources and build them. Pictures have no number, so give a new picture a new file name.
- `404.html` is what a wrong address shows. It appears at any depth, so `root: true` makes its links count from the root.
- The opening is `assets/js/landing.js`: plain WebGL 2, no library. It draws the unit in `assets/models/capsid.bin`,
  one sixtieth of the virus, 60 times and lays a simulated micrograph over it, which a click clears. Place and size of the virus stand in
  `site.css` under `.landing canvas`. It must keep working by keyboard, with reduced motion (nothing moves), without
  WebGL (a still picture) and without JavaScript (the menu is open).
- Look ("Micrograph", chosen by the owner in December 2026): the colours are CSS variables at the top of
  `site.css`: `--grey` `#cfcfcc` under every picture, `--paper` `#f1f1ee` for reading, `--black` `#121311`,
  `--quiet` `#4a4c49` and one accent, `--accent` `#2f4bff`, for the part being studied. The accent is a field,
  a line or a focus ring; as text only large, in the menu of the landing page. Font Archivo, served from this
  repository: headlines wide (119%) and in sentence case. No capitals, bars under titles, round pictures, shadows
  or gradients. Write `text-decoration-thickness` on its own: Safari before 26.2 drops `underline 3px`.
- The structures are real entries of the Protein Data Bank, drawn by `_src/pictures/`; read its `README.md`
  before you change or add one. They are other groups' work and stand in for the lab's own: caption each with
  "Structure by", its paper and its entry, and never word it as if the lab had solved it. Entry 37YC holds only the
  variable domains of the antibody fragments. The landing page has no caption, so the last caption of the Research
  page credits its picture and says that the micrograph is simulated: keep that sentence.
- Files and folders whose names start with `_` or `.` are not published, and `_config.yml` has no
  `include:` that changes this. That is why sources live under `_src/` and these notes under `.claude/`.
- A file without front matter is copied to the site as it is. The built pages under `virtual-lab/` depend
  on this: they are whole documents, so they must never start with a `---` block, or Jekyll would wrap them
  in `_layouts/page.html`.
- Merging into `main` publishes. Put anything that changes the visible site on a branch and open a pull
  request.

# Virtual lab

Practice tools that let students try a technique before they stand at the bench. Each tool is one static
page under `virtual-lab/`, with its sources under `_src/`. The menu's Virtual lab page is `virtual-lab.html`
in the root, which is separate from that folder. It lists the tools: one `<article class="bench">`
per tool, with a picture (4:3, 1440 by 1080), a link and a short description. The cell in 3D also stands in the menu of
the landing page, as "3D cell": take a new picture of it (`assets/images/tool-cell-3d.webp`) when its look changes. It has a
look of its own, dark teal with gold and the font Outfit, which stays in `site.css` only for that page; the cryo-EM walk-through uses the same font files.

## Lab world (off the website)

- Taken off the website on 31 December 2026, for now; the owner keeps the code and runs it as one file on their computer:
  `python3 build.py --preview` writes `_src/lab-world/dist/preview.html`. `python3 build.py` still writes
  `virtual-lab/lab/` for the tests; `.gitignore` keeps it out. To put it back online, see the Git history of
  `.gitignore`, `virtual-lab.html` and `assets/images/` around that date.
- Page: `virtual-lab/lab/`, written by the build. Sources: `_src/lab-world/`; read its `README.md`, and
  `PLAN.md` for the rules, the build order and the sources still to find.
- A small lab that a student walks through in 3D, in third person: the camera follows behind the student (`src/pov.js`, `src/models.js`; chosen by the owner, 31 December 2026), or on a pixel art map
  seen from above, with a button to switch. The rooms, texts and rules are the same data. Without WebGL or with reduced
  motion it opens on the map. It loads three.js from `virtual-lab/fplc-3d/three.min.js`. The lab fills the window under
  the banner (body class `game`); texts, buttons and the list lie over it; the README's "The page" says how. Five stations follow one protein
  from gene to structure. Cloning and protein expression each open a bench of their own inside the page;
  purification leads to the FPLC 3D trainer and cryo-EM to its walk-through; SDS-PAGE says "coming".
- A bench is a facing-off scene on a canvas with three jobs and a Run, built on `src/bench.js`: the canvas and
  its wipe, the animation loop, the source marks, the questions, the menu, the meter, the banner and the way
  back. A station module exports `make(bench)` and returns `height`, `paint`, `pose`, `start`, `win`, `state`
  and `panel`. New shared machinery goes in `bench.js`, not in one station. In the 3D lab `src/plasmid3d.js` and
  `src/flask3d.js` show the same scenes from `pose()`.
- The cloning bench (`src/cloning.js`, `src/cloning.json`): the student faces a finished plasmid and works
  through Design gene fragment, Cloning strategy and Plasmid preparation.
- The protein expression bench (`src/expression.js`, `src/expression.json`): the student faces a flask of
  cells and works through Choose the host (E. coli, yeast, HEK293), Grow and induce, and When it does not work.
- In both, every paragraph carries a source key, or `general`, `example`, `unverified` or `lab`; the sources
  are listed under the questions, with a DOI for each paper. Add a claim and you add its tag, or the tests fail.
- Commands, from `_src/lab-world/`: `python3 build.py`, `node test/world.test.js`, `node test/cloning.test.js`,
  `node test/expression.test.js`, `python3 test/walk.py` with `phone`, `desktop`, `calm` and `nocanvas`,
  `python3 test/pov.py` with `phone`, `desktop`, `calm` and `nowebgl`,
  `python3 test/window.py` with `map` or `pov` and `mouse` or `touch` (after any change to the layout),
  `python3 test/monkey.py` with the same two words (plays at random and reports what breaks),
  `python3 test/again.py` with `phone`, `desktop` and `calm` (what once went wrong: add a check for every fault found), and
  `python3 test/cloning.py` and `python3 test/expression.py` with `phone`, `desktop` and `nocanvas`.
- Facts come from published documents; a number without one is marked illustrative. The methods are general
  textbook ones, except in the protein expression station, where the numbers come from the lab's own
  `Standard protein expression protocols` (24 December 2026): that document is cited as a source of its own,
  without a DOI, and named as the lab's in the list. Every station can be reached on foot and from the list, and every word
  is real HTML, never only in the picture. The art was supplied by the lab
  or drawn to match it; nothing comes from a published game.
- `PLAN.md` ends with a handover: where the work stands, how to start a session on it, and the parts still to
  build, one session each. Read it before starting anything here, and leave it true when you hand back.
- Lab editor: `python3 build.py --editor` makes a visual editor that is kept as a private artifact titled
  "Lab editor – Sørensen lab". When a message starts with "Changes from the lab editor", save it to a file, run
  `python3 editor/apply.py FILE`, rebuild, run all tests, publish, and update the artifact. See the `README.md`.

## Cryo-EM: from grid to model

- Page: `virtual-lab/cryo-em/`, written by the build. Sources: `_src/cryo-em/`; read its `README.md`. Listed in `virtual-lab.html`,
- A first-person 3D walk-through in seven scenes: freezing (Leica GP2), clipping and loading, screening and data collection on a
  Glacios with a simplified EPU, 2D classification, the 3D map and model building. Students choose nothing: a robot guides them
  through a standard protocol in short speech bubbles, with good and bad examples. Nothing may scroll on a phone.
- Its look is its own, like the cell in 3D: dark teal with gold and the font Outfit. It takes only the font files and the favicon
  from the site, not `site.css`, and shares `three.min.js` with the FPLC trainer.
- Commands, from `_src/cryo-em/`: `python3 build.py`, `node test/model.test.js`, `node test/fit.js`, `node test/play.js` with `phone`, `desktop`, `calm`
  and `no3d` (in halves with `TO=70` and `FROM=70`). Never edit the built page by hand. `python3 build.py --artifact` makes the private
  artifact titled "Cryo-EM: from grid to model", where the lab tries a change first.

## FPLC 3D trainer

- Page: `virtual-lab/fplc-3d/` (`index.html` and `three.min.js`, both written by the build).
- Sources: `_src/fplc-3d/`. Read its `README.md` before changing anything.

A 3D model of an ÄKTA pure type chromatography system. Students tap a part to read what it does and what it is
connected to, turn the four valves and see the liquid take another way, look inside the column (affinity or size
exclusion, in three steps, with the UV curve forming below), follow the liquid on a tour, or take a small quiz. The set-up, method, run and results stages were removed on purpose in December 2026; they are in the
Git history at `854b3cd`.

Commands, run from `_src/fplc-3d/`:

    npm install                 # once: three.js 0.128.0 for the build and the tests
    python3 build.py            # writes virtual-lab/fplc-3d/
    node test/flow.test.js
    python3 test/walk.py phone  # also: desktop
    python3 test/extra.py

The browser tests need Python with Playwright and a Chrome or Chromium. Run all of them before a pull
request, and look at the page in a browser as well (add `shots` to a `walk.py` call for screenshots).

Never edit `virtual-lab/fplc-3d/index.html` by hand. Change `_src/fplc-3d/src/`, rebuild, and commit the
sources and the built files together.

The page brings its own header and styles, with the site's look. From the site it uses `assets/css/site.css` (for the
font) and `assets/images/favicon.svg`; `build.py` holds both paths, so change them there if those files move. It keeps
its own small set of colour variables, because the version for a Claude artifact is built without `site.css`: when a
colour of the site changes, change it in `src/page.html` as well.

### Rules for this trainer

- Facts about the instrument and the column come from the manufacturer's documents listed below. Do not write
  product details from memory: check the document or leave the detail out. All texts are in `src/parts.js`. The
  page's "About this trainer and its sources" section says what is sourced, illustrative and simplified. Keep it true.
- It is a generic FPLC of the ÄKTA pure type. No manufacturer logos or styling, and no copies of UNICORN's screens.
- Plain HTML, CSS and JavaScript. No server, no login, no tracking. three.js r128 is the only library, and
  on the site it is served from the site.
- Phones first. The model stays in view while the panel scrolls, touch targets are at least 36 px high,
  every tap on the model can also be made from the list under it, and the page still works without WebGL
  and with reduced motion.
- The texts are for students who have not used the instrument: plain English and short sentences.

### Sources

- ÄKTA pure User Manual (Cytiva, 29119969 AD): modules, port names, valve positions, set-up steps, method
  phases, starting and controlling a run. Copy used:
  https://ueb1.sci.muni.cz/ofiz/wp-content/uploads/2023/09/16308_10061.pdf
- StrepTrap XT, 1 mL and 5 mL, Instructions for Use (Cytiva, 29401328 AC):
  https://cdn.cytivalifesciences.com/api/public/content/digi-32763-pdf

Illustrative, not from any document: the 3D shapes, colours, tubing routes, the positions of the ports on the
valve heads, the sample, the 90-tube rack, the look inside the column, and where the sample pump, the fraction collector and the waste
container stand.

### Open points

- Tested in headless desktop Chrome at phone and desktop size. Not yet tried on a real phone.
- The module layout follows the manual's example configuration, not the lab's own instrument.
- An earlier 2D "FPLC run trainer" (a manual run with valves and a chromatogram) exists outside this
  repository. Its model was the basis of the removed `src/engine.js`.

## The cell in 3D

- Page: `virtual-lab/cell-3d/`, written by the build. Sources: `_src/cell-3d/`; read its `README.md`, which also says where
  the work stands. Listed in `virtual-lab.html`.
- A realistic animal cell, cut open. Every element has an id in `src/anatomy.js`, a text in `src/words.js` and a place for the
  camera. It shares `three.min.js` with the FPLC trainer.
- Commands, from `_src/cell-3d/`: `python3 build.py`, `python3 test/walk.py` with `phone`, `desktop` (each also in halves, `look` and `films`), `nowebgl` and `live`, and
  `python3 test/shots.py` for pictures. Never edit the built page by hand.

# Skerry Flight

- Page: `skerry-flight/`, a flight simulator that runs in the browser. It is reached by its direct link and is
  not in the menu or on the Virtual lab page.
- It is a public copy of the game, whose own repository is private. Change the game there, not here.
- The copy differs from the original: the street addresses are taken out of `data/town.json` and the code, the
  fonts are served from `fonts/`, and the `vendor` folder is called `lib`, because `.gitignore` skips every
  folder named `vendor`. Do the same whenever a newer version is copied over.
- Keep the map credits at the bottom of the game's menu: the data licences require them.
