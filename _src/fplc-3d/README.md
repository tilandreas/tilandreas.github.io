# FPLC 3D trainer: sources

The page students open is `virtual-lab/fplc-3d/index.html` in this repository. It is built from the files
in this folder. The folder name starts with an underscore, so GitHub Pages does not publish it.

The trainer is a practice lab for an ÄKTA pure type chromatography system. Students find the parts on a 3D
model, set the instrument up, write a method from phases, watch the run on the model with a live
chromatogram, and pool fractions. Two runs: Strep-Tactin XT affinity with the sample pump, size exclusion
with a sample loop. One page, no server.

## Files

- `src/engine.js`: the simulation model. It has no page access, so it also runs in Node. Column and system
  numbers are at the top, each tagged `[src]` (from a manufacturer document) or `[ill]` (illustrative).
  It covers manual runs, the sample pump route, methods made of phases, Hold, and the rack size.
- `src/scene.js`: the 3D instrument, built from simple shapes with three.js. Module positions, ports,
  valve positions (`VALVES`, `CHANNELS`) and camera views (`VIEWS`) are tables at the top.
- `src/app.js`: the page around both: part descriptions (`info`), the tour (`TOUR`), set-up steps
  (`buildTasks`), the method form, the run, the chromatogram and the results.
- `src/page.html`: markup and styles. The build places the scripts in it and fills in the few lines that
  differ between the lab site and a Claude artifact.
- `build.py`: writes the page.
- `test/`: `engine.test.js` and `method.test.js` check the model in Node. `walk.py` goes through a whole
  session in headless Chrome. `extra.py` checks real taps, drags, a pinch, alarms, a reload, and what
  happens without WebGL or without the three.js library. `common.py` serves the built page to the browser
  straight from the repository.

## Build

    npm install                 # once: fetches three.js 0.128.0, which the build copies and the tests use
    python3 build.py            # writes ../../virtual-lab/fplc-3d/index.html and three.min.js

Commit the sources and the built files together. Do not edit the built `index.html` by hand.

`three.min.js` is the unchanged `build/three.min.js` of the npm package `three`, version 0.128.0 (MIT
licence, notice at the top of the file). `package-lock.json` pins its checksum.

    python3 build.py --artifact # dist/index.html: one file for a Claude artifact, three.js from a CDN

## Test

    node test/engine.test.js && node test/method.test.js
    python3 test/walk.py phone affinityPump
    python3 test/walk.py phone sec
    python3 test/walk.py desktop affinityPump
    python3 test/walk.py desktop sec
    python3 test/extra.py

The browser tests need Python with Playwright (`pip install playwright`) and a Chrome or Chromium: the one
at `/usr/bin/google-chrome`, the one named in the `CHROME` variable, or the one from `playwright install
chromium`. They test the built page, so build first. Add `shots` to a `walk.py` call to get screenshots
in `shots/`.

To look at the page yourself, open `virtual-lab/fplc-3d/index.html` in a browser. All its paths are
relative, so it also works from disk.

## Adapting it

- Another column, sample or buffer: the scenario blocks at the top of `src/engine.js`. For the size
  exclusion column, replace the elution volumes (`ve`) with those from your own column's calibration.
- Where a module sits on the instrument: `GX`, `GY` and the module blocks in `src/scene.js`.
- Texts of the set-up steps and of the parts: `buildTasks` and `info` in `src/app.js`.
- A link from the site to the trainer: add it to `virtual-lab.html`. Nothing links to the trainer yet.

## What is and is not from the manufacturer's documents

The page's own "About this trainer and its numbers" section lists it. In short: module names, port names,
valve positions, the order of the set-up steps, column data and phase names follow the ÄKTA pure user
manual and the column instructions. The 3D shapes, tubing routes, port positions on the valves, the samples
and all peak shapes are illustrative. The method stage is this trainer's own layout and does not copy
UNICORN.
