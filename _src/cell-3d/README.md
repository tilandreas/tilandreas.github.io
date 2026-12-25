# The cell in 3D: sources

The page is `virtual-lab/cell-3d/index.html`, written by the build from the files here. It is a 3D model of an animal
cell, cut open: turn it, zoom in, and tap a part to read what it does.

**Where it stands (25 December 2026):** level 1, the whole cell, as a first look at the design. The page is not in the
list on the Virtual lab page yet. Later levels, agreed as an idea but not built: going inside the organelles, the
molecular machines, and real structures from the Protein Data Bank. A guided journey after one protein is on hold.

The lab's wishes for the look: little text, the picture and the function first. A part is explained only in a speech bubble, and only
after a click; names on the model are off until someone turns them on. The function is shown as a short film:
the nucleus, the rough ER, the Golgi and the plasma membrane have one. `ROUTE` in `app.js` is the order. Only the next part on it can be opened, and those already seen;
everything else in the cell cannot be tapped, and the list shows only the route. An arrow points at the next part, and `next` in a film names
the part that its bubble leads to. The texts of the other parts wait in `words.js` until they get films.

Small names can follow the molecules while they work: `names` in a film, each with a place, a text and `on` (`F.names` in `film.js`). All four films have them. EGF is drawn without a sugar tree:
its precursor carries one, but no paper was found that settles it for the finished protein.

In a film there is no title in the bubble (`quiet`), and only what matters in a step is bright: `lit` in the step says how bright, by the name given with `st.part()` or by the id of an element.

## Files

- `src/shapes.js`: tools for shapes. Noise, surfaces from a formula, tubes, flat sacs, scattered copies.
- `src/anatomy.js`: what is in the cell, where it sits, its shape and colour, and where the camera stands for each part
  (`anchor`). Each section starts its own random series, so a change in one does not move the others.
- `src/view.js`: materials, light, shadow, shading in corners, blur in the distance, camera, and finding what was tapped.
- `src/film.js`: what the films share: a stage, moving rods, balls and lumps, and the list `root.Stories`.
- `src/rer.js`: the film of the rough ER. The message meets a ribosome, the signal and the signal particle bring it to the ER, the
  first part of the protein folds as it comes, more ribosomes follow (a polysome), the chains of a disome pair up in cis and, in a second scene,
  in trans, and the last part folds after release. The messenger RNA and the signal particle stay outside; the tests check it.
- `src/golgi.js`: the film of the Golgi. A vesicle comes from the ER, the sac rises with the protein in it, the sugars are rebuilt, and
  two vesicles leave: one opens at the cell surface, one joins a lysosome.
- `src/surface.js`: the film of the plasma membrane, the last stop: a motor brings the vesicle, it opens, one protein stays in the membrane, and
  three examples of jobs follow (a growth factor and its receptors, antibodies on a virus, collagen).
- `src/nucleus.js`: the film of the nucleus. A gene opens, is copied, the introns are cut out, and the messenger RNA leaves through a
  pore. `STEPS` holds the times and the short lines. The picture follows from the time alone (`set(t, time)`).
- `src/words.js`: the texts, one short sentence for each part, and the note at the end of the list.
- `src/app.js` and `src/page.html`: the speech bubble, the list, the names, the tools, markup and styles.

A film for another part: add a maker under the part's id in `root.Stories`, with the same fields as the nucleus. The view and the
bubble then play it. The visitor
starts it with “See how it works” and can leave it with “Skip film”, which counts as seen; it plays once and goes back to the part. Without motion the dots in the bubble show a still picture of each step.

An element needs the same id in `IDS` in `anatomy.js`, in `WORDS` in `words.js`, and an `anchor`. The tests check it.

A step can have `more`: a few sentences behind “Read more” in the bubble, with keys of papers in `SOURCES` in `words.js`. The film waits while
they are open. Every claim in such a text comes from the papers it names. Read in full: Bertolini 2021, Gemmer 2023, Koubek 2025, Liutkute 2020, Robinson 2020.
Read as abstracts: the others; of Warner 1963 only the title. Keep these limits true when you change a text (checked December 2026):

- The signal does not enter the ER first: it settles in the wall of the channel with its front end towards the cytosol and is cut off there.
- A disome is, for this lab, two ribosomes whose growing chains pair up: in cis on one message (leading and lagging), or in trans on two.
- Pairing of growing chains in the ER is proposed, not shown. For lamin the evidence for cis is indirect; for trans in a homodimer it is PheA in
  E. coli, a preprint. No rule for cis or trans is known.
- The lab wants it to be plain that these are different paths, not one recipe, and that a protein can mix them: hence `tag` in the steps and the
  last scene with three proteins and their `marks`. They end in different shapes (`final` in `rer.js`), because the path can affect the shape.
- What decides between folding during and after synthesis is only partly known, and many proteins do both.
- In the nucleus film the first intron is cut out while the RNA is still being made, the intron leaves as a loop with a tail, and the export proteins
  sit near the cap. In the Golgi film the purple protein goes to an endosome, never straight to a lysosome. Papers read as abstracts, except
  De Magistris 2021, Moremen 2012 and Varki 2017.
- At the cell surface all papers were read as abstracts. In the EGF receptor the ligand is not the bridge: each receptor binds its own and they
  pair by their arms. Growth hormone is disputed and the insulin receptor is a pair from the start, so neither fits that scene.
- The LDL receptor is not a clean example of folding after synthesis: a 2020 paper revised that.

## Build and test

    python3 build.py              # writes virtual-lab/cell-3d/index.html
    python3 build.py --artifact   # dist/index.html: one file for a Claude artifact, three.js from a CDN
    python3 test/walk.py phone    # also: desktop, nowebgl, live. Add look or films for one half
    python3 test/shots.py phone whole golgi closed film8.2 erfilm18.2 gfilm14.8 sfilm30.2   # pictures in shots/

three.js 0.128.0 is shared with the FPLC trainer (`virtual-lab/fplc-3d/three.min.js`), so nothing has to be installed.
The tests need Python with Playwright and a Chrome; `CHROME` can name the program.

## Open points

- Every step of the films names its papers behind “Read more”. The lab still has to check texts and films before
  the page is linked for students. The one-sentence texts of the parts are general textbook knowledge.
- The films are simplified; the notes at the top of `nucleus.js`, `rer.js`, `golgi.js` and `surface.js` say how.
- Shapes, colours, numbers and places are illustrative, and small things are drawn far too large.
- About 1.8 million triangles on a computer and 1.2 million on a phone. A slow device gets a plainer picture by itself, and at last a
  still one. Not yet tried on a real phone or a real graphics card, only in headless Chrome.
