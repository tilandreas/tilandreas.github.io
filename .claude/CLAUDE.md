# Sørensen lab website

Static site for soerensenlab.com, served by GitHub Pages from the `main` branch (custom domain in `CNAME`).

- Every page is a plain HTML file in the repository root with its styles inline. `site.css` holds only what
  all pages share: the Outfit font files, the focus outline, and a sticky header on wide screens.
- Look: deep teal `#0c2f38`, teal `#0b7485`, gold `#e3b341`, paper `#f4f7f8`, ink `#16242e`, line
  `#cbd5da`. Font Outfit, served from this repository. Page titles are uppercase with a short gold rule
  under them.
- There is no `.nojekyll` file, so GitHub Pages runs its default Jekyll build. Files and folders whose names
  start with `_` or `.` are not published. That is why sources live under `_src/` and these notes under
  `.claude/`.
- Merging into `main` publishes. Put anything that changes the visible site on a branch and open a pull
  request.

# Virtual lab

Practice tools that let students try a technique before they stand at the bench. Each tool is one static
page under `virtual-lab/`, with its sources under `_src/`.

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
- Nothing on the site links to the trainer yet. `resources.html` has empty rows for such links.
- An earlier 2D "FPLC run trainer" (a manual run with valves and a chromatogram) exists outside this
  repository. Its model is the basis of `src/engine.js`.
