# Lab world: sources

The page students open is `virtual-lab/lab/index.html`. It is built from this folder, which GitHub Pages
does not publish. `PLAN.md` says what the lab world is, what it is not, and what comes next.

## Files

- `art/`: every picture, as text. `palette.txt` lists the colours, at most sixty-two; the other files hold the sprites.
  Most are made from sprites the lab supplied; the missing machines were drawn to match.
- `rooms/`: the map. `floor.json` has the walls, doors and corridor; each other file is one room.
- `src/stations.json`: the five stations and their lines in the list. `ready` is `true` once a station is open;
  `scene` names a bench the station opens instead of a page of text, and must match a key in the page's data
  and an entry in `benchFor` in `src/app.js`.
- `src/cloning.json`, `src/expression.json`: everything each bench says, and the documents it cites. Every
  paragraph is `{"t": "...", "src": "..."}`, where `src` is a key in that file's `sources`, or `general`
  (standard textbook knowledge, no document), `example` (made up for this trainer), `unverified` (a document
  was wanted and could not be opened from here) or `lab` (a figure this lab uses, with no document).
  `test/cloning.test.js` and `test/expression.test.js` fail on a number in a paragraph that carries none of
  these. A source has a `doi`, or a `where` instead when it is not a paper: the lab's own protocol document
  is cited that way, and the page prints `where` in place of a link.
- `src/look.json`: the colours the benches' diagrams use, by name. Each must be one of the colours in
  `art/palette.txt`.
- `src/bench.js`: what the benches share — the canvas and the wipe when a scene opens, the animation loop, the
  source marks, the questions, the menu of jobs, the meter, the banner and the way back to the lab. A station
  module exports `make(bench)` and returns a scene: `height`, `paint`, `start`, `win`, `over`, `state`, `panel`.
- `src/cloning.js`, `src/expression.js`: the two benches themselves — the facing-off scene on a canvas, the
  diagrams (SVG, with their labels as real text) and the panels. New shared machinery belongs in `bench.js`,
  not in one of these.
- `src/talks.json`: what the guide, the coat rack and the notebook say.
- `src/world.js`: what is where, what you can walk on, shortest paths. No page access, so it runs in Node.
- `src/app.js`: drawing the map, walking, talking, the station list, and the switch between the two views.
  `src/page.html`: markup and styles.
- `src/pov.js`: the lab in 3D through the student's eyes: the building from `world.js`, the light, the camera, walking,
  what is ahead and what is under a tap. It knows no texts; `app.js` asks it and does the rest.
- `src/models.js`: the furniture in 3D, one function per sprite name, from simple shapes. A sprite without a model
  stands in the 3D lab as a flat picture, and `world.test.js` fails if one is in use.
- `build.py`: puts it all in one page. The one library is three.js r128, which the page loads from
  `virtual-lab/fplc-3d/`, where the FPLC trainer serves it. `test/`: see below.

## Build and test

    python3 build.py
    node test/world.test.js
    node test/cloning.test.js
    node test/expression.test.js
    python3 test/walk.py phone         # the map. also: desktop, calm (reduced motion), nocanvas
    python3 test/pov.py phone          # the 3D view. also: desktop, calm, nowebgl
    python3 test/cloning.py phone      # also: desktop, nocanvas
    python3 test/expression.py phone   # also: desktop, nocanvas

The browser tests need Python with Playwright and a Chrome or Chromium, and share `common.py` with the FPLC
trainer. Add `shots` for pictures in `shots/`. Do not edit the built page by hand; commit it with the sources.

## The two views

The page opens in 3D. It opens on the map when the device asks for less motion, when WebGL or three.js is missing, and
at the address `#map`, which the other browser tests use. The button under the picture switches, and the student keeps
the same place. Both views use the same rooms, texts and rules. A new piece of furniture needs a sprite in `art/` and a
model in `src/models.js`. The benches are still pixel art scenes.

## The lab editor

A page for moving, adding and removing furniture and editing the texts, with the real lab page inside to try
the result. It is not on the site: it lives as a private Claude artifact.

    python3 build.py --editor         # writes dist/editor.html, one file to publish as the artifact
    python3 build.py --preview        # writes dist/preview.html, the lab page as one file, for the preview artifact
    node test/editor.test.js          # the model: editor/model.js
    python3 test/editor.py phone      # also: desktop

"Copy my changes" gives a text. Save it to a file and put it into the sources with
`python3 editor/apply.py FILE`, then build, run all tests and look at the diff. It refuses changes made on
another version of the lab. After a change to the rooms, the texts, the art or the page, build the editor again
and update the artifact, so that it starts from the lab as it is.

## Art

    sprite NAME 16x20          followed by its rows, one palette character per pixel, "." is transparent
    mirror NEW OLD             the same picture, left and right swapped
    variant NEW OLD a=b c=d    the same picture with characters swapped; outline=A adds a dark line around it

Lines that start with `#` are comments. A floor tile is 16 by 16. Furniture is as wide as the squares it
stands on and may be taller: it is drawn upwards from its lowest square. Shadows and wall frames are added by
`app.js`. People are `student-WHO-plain|coat-DIRECTION-FRAME` and `guide-DIRECTION-0|1`.

## Rooms

`rows` is the room from above: `.` is free floor, a letter is furniture. Letters that touch are one object.
`objects` says what each letter is: its `sprite`, and to make it answer a `name` with a `text`, a `station`,
or a `role` that `app.js` knows (`coat`, `guide`, `notebook`). `at` is the room's top left square on the floor.

## Facts

The room texts are general knowledge without numbers, and the page says so: `world.test.js` fails on a digit
in any of them. A station that teaches brings its own sources, as the two benches do, and marks every
paragraph. A bench lists what it cited under the questions, with a DOI for each paper. The protein expression
bench also cites the lab's own protocol document for every number it gives: that one has no DOI, and is listed
as the lab's own.
