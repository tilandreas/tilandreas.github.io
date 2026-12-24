# FPLC 3D trainer: sources

The page students open is `virtual-lab/fplc-3d/index.html` in this repository. It is built from the files
in this folder. The folder name starts with an underscore, so GitHub Pages does not publish it.

The trainer is a 3D model of an ÄKTA pure type chromatography system. Students tap a part and read what it
does, what to know at the bench and what it is connected to. The four valves can be turned, and the liquid then
takes another way through the tubing. They can look inside the column, where proteins move
between the beads and the UV curve forms. There is also a tour along the flow path and a small quiz. One page, no
server.

Until December 2026 the trainer also had a set-up, a method editor, a simulated run and fraction pooling. They
are in the Git history: `git show 854b3cd:_src/fplc-3d/src/engine.js`, and the other files of that commit.

## Files

- `src/parts.js`: the words. The text of every part, the valve positions, the tour, and the sources.
- `src/flow.js`: what each tubing joins, and which way the liquid goes for a set of valve positions. No page
  access, so it also runs in Node.
- `src/scene.js`: the 3D instrument, built from simple shapes with three.js. Module positions, ports, valve
  positions (`VALVES`, `CHANNELS`) and camera views (`VIEWS`) are tables at the top.
- `src/inside.js`: the look inside the column: a small model of proteins between beads, for an affinity and a
  size exclusion column, and the drawing of it. The model also runs in Node.
- `src/app.js`: the page around the model: taps, the card, the valves, the look inside, the tour and the quiz.
- `src/page.html`: markup and styles. The build places the scripts in it and fills in the few lines that
  differ between the lab site and a Claude artifact.
- `build.py`: writes the page.
- `test/`: `flow.test.js` checks the ways of the liquid and the texts in Node. `walk.py` goes through a whole
  visit in headless Chrome. `extra.py` checks what happens without WebGL, without three.js and with reduced
  motion. `common.py` serves the built page to the browser straight from the repository.

## Build

    npm install                 # once: fetches three.js 0.128.0, which the build copies and the tests use
    python3 build.py            # writes ../../virtual-lab/fplc-3d/index.html and three.min.js

Commit the sources and the built files together. Do not edit the built `index.html` by hand.

`three.min.js` is the unchanged `build/three.min.js` of the npm package `three`, version 0.128.0 (MIT
licence, notice at the top of the file). `package-lock.json` pins its checksum.

    python3 build.py --artifact # dist/index.html: one file for a Claude artifact, three.js from a CDN

## Test

    node test/flow.test.js
    python3 test/walk.py phone        # also: desktop
    python3 test/extra.py

The browser tests need Python with Playwright (`pip install playwright`) and a Chrome or Chromium: the one
at `/usr/bin/google-chrome`, the one named in the `CHROME` variable, or the one from `playwright install
chromium`. They test the built page, so build first. Add `shots` to a `walk.py` call to get screenshots
in `shots/`.

To look at the page yourself, open `virtual-lab/fplc-3d/index.html` in a browser. All its paths are
relative, so it also works from disk.

## Adapting it

- A text: `src/parts.js`. A new part also needs a shape in `src/scene.js` with the same id and name.
- Where a module sits on the instrument: `GX`, `GY` and the module blocks in `src/scene.js`.
- A tubing: `TUBES` in `src/flow.js` for what it joins, `setTube` in `src/scene.js` for its route.
- The link from the site to the trainer, with its short description, is in `virtual-lab.html`.

## What is and is not from the manufacturer's documents

The page's own "About this trainer and its sources" section says it. In short: module names, port names, valve
positions and the numbers in the texts follow the ÄKTA pure user manual and the column instructions. The 3D
shapes, colours, tubing routes and port positions on the valves are illustrative, and so is the look inside the
column.
