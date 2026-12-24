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
  from gene to structure. Cloning and protein expression each open a bench of their own inside the page;
  purification leads to the FPLC 3D trainer; the other two say "coming".
- A bench is a facing-off scene on a canvas with three jobs and a Run, built on `src/bench.js`: the canvas and
  its wipe, the animation loop, the source marks, the questions, the menu, the meter, the banner and the way
  back. A station module exports `make(bench)` and returns `height`, `paint`, `start`, `win`, `over`, `state`
  and `panel`. New shared machinery goes in `bench.js`, not in one station.
- The cloning bench (`src/cloning.js`, `src/cloning.json`): the student faces a finished plasmid and works
  through Design gene fragment, Cloning strategy and Plasmid preparation.
- The protein expression bench (`src/expression.js`, `src/expression.json`): the student faces a flask of
  cells and works through Choose the host (E. coli, yeast, HEK293), Grow and induce, and When it does not work.
- In both, every paragraph carries a source key, or `general`, `example`, `unverified` or `lab`; the sources
  are listed under the questions, with a DOI for each paper. Add a claim and you add its tag, or the tests fail.
- Commands, from `_src/lab-world/`: `python3 build.py`, `node test/world.test.js`, `node test/cloning.test.js`,
  `node test/expression.test.js`, `python3 test/walk.py` with `phone`, `desktop`, `calm` and `nocanvas`, and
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
- `virtual-lab.html` links to it and names the stations that are open; update that text when one opens. Not yet
  tried on a real phone.

## FPLC 3D trainer

- Page: `virtual-lab/fplc-3d/` (`index.html` and `three.min.js`, both written by the build).
- Sources: `_src/fplc-3d/`. Read its `README.md` before changing anything.

A practice lab for an ÄKTA pure type chromatography system, in five stages: explore the parts on a 3D model
(with a tour along the flow path and a quiz), set the instrument up, write a method from phases, run it on
the model with a live chromatogram, pool fractions. Two runs: Strep-Tactin XT affinity with the sample
pump, and size exclusion with a sample loop.

Commands, run from `_src/fplc-3d/`:

    npm install                 # once: three.js 0.128.0 for the build and the tests
    python3 build.py            # writes virtual-lab/fplc-3d/
    node test/engine.test.js && node test/method.test.js
    python3 test/walk.py phone affinityPump     # also: phone sec, desktop affinityPump, desktop sec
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

- Facts about the instrument, the columns and the instrument software come from the manufacturer's
  documents listed below. Do not write product details from memory. Check the document, or mark the item as
  illustrative: in `src/engine.js` every number carries `[src]` or `[ill]`, and the page's "About this
  trainer and its numbers" section lists what is sourced, what is illustrative and what is not simulated.
  Keep both true.
- It is a generic FPLC of the ÄKTA pure type. No manufacturer logos or styling. The method stage is this
  trainer's own layout: it teaches the building blocks of UNICORN (phases, column volumes, sample
  application, fractionation) and must not reproduce UNICORN's screens.
- Plain HTML, CSS and JavaScript. No server, no login, no tracking. three.js r128 is the only library, and
  on the site it is served from the site.
- Phones first. The model stays in view while the panel scrolls, touch targets are at least 36 px high,
  every tap on the model can also be made from the list under it, and the page still works without WebGL
  and with reduced motion.
- The texts are for students who have not used the instrument: plain English, short sentences, and each
  step says why. Wrong moves in the set-up are refused with an explanation. Mistakes in the method play
  out in the run.

### Sources

- ÄKTA pure User Manual (Cytiva, 29119969 AD): modules, port names, valve positions, set-up steps, method
  phases, starting and controlling a run. Copy used:
  https://ueb1.sci.muni.cz/ofiz/wp-content/uploads/2023/09/16308_10061.pdf
- StrepTrap XT, 1 mL and 5 mL, Instructions for Use (Cytiva, 29401328 AC):
  https://cdn.cytivalifesciences.com/api/public/content/digi-32763-pdf
- Superdex 200 Increase 5/150 GL and 10/300 GL, Instructions for Use (Cytiva, 29027271 AI):
  https://cdn.cytivalifesciences.com/api/public/content/digi-16443-pdf

Not verified: the elution volumes of the size exclusion column (void volume 8.2 mL, a 44 kDa protein at
14.1 mL). They come from a search excerpt of one published calibration that could not be opened in full.
Replace them with the lab's own calibration.

Illustrative, not from any document: the samples, peak shapes, binding and release on the affinity column,
conductivities, tubing volumes (including the 0.3 mL of the sample pump tubing), the 90-tube rack, back
pressures, the 3D shapes, tubing routes, the positions of the ports on the valve heads, and where the
sample pump, the fraction collector and the waste container stand.

### Open points

- Tested in headless desktop Chrome at phone and desktop size. Not yet tried on a real phone.
- The module layout follows the manual's example configuration, not the lab's own instrument.
- An earlier 2D "FPLC run trainer" (a manual run with valves and a chromatogram) exists outside this
  repository. Its model is the basis of `src/engine.js`.
