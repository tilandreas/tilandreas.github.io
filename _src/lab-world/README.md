# Lab world: sources

The page students open is `virtual-lab/lab/index.html`. It is built from this folder, which GitHub Pages
does not publish. `PLAN.md` says what the lab world is, what it is not, and what comes next.

## Files

- `art/`: every picture, as text. `palette.txt` lists the colours, at most sixty-two; the other files hold the sprites.
  Most are made from sprites the lab supplied; the missing machines were drawn to match.
- `rooms/`: the map. `floor.json` has the walls, doors and corridor; each other file is one room.
- `src/stations.json`: the five stations and their lines in the list. `ready` is `true` once a station is open;
  `scene` names a bench the station opens instead of a page of text.
- `src/cloning.json`: everything the cloning bench says, and the papers it cites. Every paragraph is
  `{"t": "...", "src": "..."}`, where `src` is a key in its `sources`, or `general` (standard textbook
  knowledge, no document), `example` (made up for this trainer) or `unverified` (a document was wanted and
  could not be opened from here). `test/cloning.test.js` fails on a number in a paragraph that carries
  neither a source nor `example`.
- `src/look.json`: the colours the cloning bench's diagrams use, by name. Each must be one of the colours in
  `art/palette.txt`.
- `src/cloning.js`: the cloning bench: the facing-off scene on a canvas, the four choices, the diagrams
  (SVG, with their labels as real text) and the questions.
- `src/talks.json`: what the guide, the coat rack and the notebook say.
- `src/world.js`: what is where, what you can walk on, shortest paths. No page access, so it runs in Node.
- `src/app.js`: drawing, walking, talking, the station list. `src/page.html`: markup and styles.
- `build.py`: puts it all in one page. No libraries. `test/`: see below.

## Build and test

    python3 build.py
    node test/world.test.js
    node test/cloning.test.js
    python3 test/walk.py phone        # also: desktop, calm (reduced motion), nocanvas
    python3 test/cloning.py phone     # also: desktop, nocanvas

The browser tests need Python with Playwright and a Chrome or Chromium, and share `common.py` with the FPLC
trainer. Add `shots` for pictures in `shots/`. Do not edit the built page by hand; commit it with the sources.

## The lab editor

A page for moving, adding and removing furniture and editing the texts, with the real lab page inside to try
the result. It is not on the site: it lives as a private Claude artifact.

    python3 build.py --editor         # writes dist/editor.html, one file to publish as the artifact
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
in any of them. A station that teaches brings its own sources, as the cloning bench does in `cloning.json`,
and marks every paragraph. The bench lists what it cited under the questions, with a DOI for each.
