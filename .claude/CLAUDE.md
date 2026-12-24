# Sørensen lab website

Static site for soerensenlab.com, served by GitHub Pages from the `main` branch (custom domain in `CNAME`).
`README.md` has the full file layout, how to preview the site, and steps for common changes.

- GitHub Pages runs Jekyll with the settings in `_config.yml` on every push to `main`. The pages in the
  root (`index.html`, `research.html`, `virtual-lab.html`, `about.html`) hold only their front matter and
  their own content. Their file names are their web addresses.
- `_layouts/base.html` is the `<head>` of every page. `_layouts/page.html` adds the header, the title and
  the footer, and is the default layout; `index.html` uses `base`. The menu is `_data/navigation.yml`, and
  the contact footer of About us is `_includes/contact.html`.
- Styles are classes in `assets/css/site.css`, not inline; `assets/css/landing.css` is for `index.html`
  only. Scripts, fonts, images and the landing video are in the other folders under `assets/`.
- Look: the colours are CSS variables at the top of `site.css`: `--navy` `#0c2f38`, `--teal` `#0b5a6e`,
  `--link` `#0b7485`, `--gold` `#e3b341`, `--ink` `#16242e`, `--ink-soft` `#51606b`, `--line` `#cbd5da`,
  `--footer-text` `#9fb6bc`, and the backgrounds `--bg-white` `#ffffff`, `--bg-pale` `#f4f7f8` and
  `--bg-mist` `#e7edf0`. Font Outfit, served from this repository. Page titles are uppercase with a short
  gold rule under them.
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
in the root, which is separate from that folder. It lists the tools: one `<div class="resource">`
per tool, with a link and a short description.

## Lab world

- Page: `virtual-lab/lab/`, written by the build. Sources: `_src/lab-world/`; read its `README.md`, and
  `PLAN.md` for the rules, the build order and the sources still to find.
- A floor plan seen from above, in pixel art, that a student walks through. Five stations follow one protein
  from gene to structure. Cloning opens a bench of its own inside the page; purification leads to the FPLC 3D
  trainer; the other three say "coming".
- The cloning bench (`src/cloning.js`, `src/cloning.json`): the student faces a finished plasmid and works
  through Design gene fragment, Cloning strategy and Plasmid preparation, each with diagrams and questions;
  Run leaves. Every paragraph carries a source key, or `general`, `example` or `unverified`; the sources are
  papers, cited with DOIs under the questions. Add a claim and you add its tag, or the tests fail.
- Commands, from `_src/lab-world/`: `python3 build.py`, `node test/world.test.js`, `node test/cloning.test.js`,
  `python3 test/walk.py` with `phone`, `desktop`, `calm` and `nocanvas`, and `python3 test/cloning.py` with
  `phone`, `desktop` and `nocanvas`.
- The methods are general, not the lab's own protocols. Facts come from published documents; a number
  without one is marked illustrative. Every station can be reached on foot and from the list, and every word
  is real HTML, never only in the picture. The art was supplied by the lab
  or drawn to match it; nothing comes from a published game.
- `PLAN.md` ends with a handover: where the work stands, how to start a session on it, and the parts still to
  build, one session each. Read it before starting anything here, and leave it true when you hand back.
- Lab editor: `python3 build.py --editor` makes a visual editor that is kept as a private artifact titled
  "Lab editor – Sørensen lab". When a message starts with "Changes from the lab editor", save it to a file, run
  `python3 editor/apply.py FILE`, rebuild, run all tests, publish, and update the artifact. See the `README.md`.
- `virtual-lab.html` links to it and names the stations that are open; update that text when one opens. Not yet
  tried on a real phone.

## FPLC 3D trainer

- Page: `virtual-lab/fplc-3d/` (`index.html` and `three.min.js`, both written by the build).
- Sources: `_src/fplc-3d/`. Read its `README.md` before changing anything.

A 3D model of an ÄKTA pure type chromatography system. Students tap a part to read what it does and what it is
connected to, turn the four valves and see the liquid take another way, follow the liquid on a tour, or take a
small quiz. The set-up, method, run and results stages were removed on purpose in December 2026; they are in the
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

The page brings its own header and styles. From the site it uses `assets/css/site.css` (for the font) and
`assets/images/favicon.svg`; `build.py` holds both paths, so change them there if those files move. Its own
colour variables come after `site.css` and win over it: here `--teal` is `#0b7485`, which the site calls
`--link`, and `--deep` is the site's `--navy`.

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
valve heads, the sample, the 90-tube rack, and where the sample pump, the fraction collector and the waste
container stand.

### Open points

- Tested in headless desktop Chrome at phone and desktop size. Not yet tried on a real phone.
- The module layout follows the manual's example configuration, not the lab's own instrument.
- An earlier 2D "FPLC run trainer" (a manual run with valves and a chromatogram) exists outside this
  repository. Its model was the basis of the removed `src/engine.js`.
