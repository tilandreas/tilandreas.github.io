# The cell in 3D: sources

The page is `virtual-lab/cell-3d/index.html`, written by the build from the files here. It is a 3D model of an animal
cell, cut open: turn it, zoom in, and tap a part to read what it does.

**Where it stands (25 December 2026):** level 1, the whole cell, as a first look at the design. The page is not in the
list on the Virtual lab page yet. Later levels, agreed as an idea but not built: going inside the organelles, the
molecular machines, and real structures from the Protein Data Bank. A guided journey after one protein is on hold.

The lab's wishes for the look: little text, the picture and the function first. A part is explained only in a speech bubble, and only
after a click; names on the model are off until someone turns them on. The function is shown as a short film:
the nucleus has one, as the first try of the style. The others follow when the lab has approved it.

## Files

- `src/shapes.js`: tools for shapes. Noise, surfaces from a formula, tubes, flat sacs, scattered copies.
- `src/anatomy.js`: what is in the cell, where it sits, its shape and colour, and where the camera stands for each part
  (`anchor`). Each section starts its own random series, so a change in one does not move the others.
- `src/view.js`: materials, light, shadow, shading in corners, blur in the distance, camera, and finding what was tapped.
- `src/nucleus.js`: the film of the nucleus. A gene opens, is copied, the introns are cut out, and the messenger RNA leaves through a
  pore. `STEPS` holds the times and the short lines. The picture follows from the time alone (`set(t, time)`).
- `src/words.js`: the texts, one short sentence for each part, and the note at the end of the list.
- `src/app.js` and `src/page.html`: the speech bubble, the list, the names, the tools, markup and styles.

A film for another part: add a maker under the part's id in `root.Stories`, with the same fields as the nucleus. The view and the
bubble then play it. The visitor
starts it with “See how it works”; it plays once and goes back to the part. Without motion the dots in the bubble show a still picture of each step.

An element needs the same id in `IDS` in `anatomy.js`, in `WORDS` in `words.js`, and an `anchor`. The tests check it.

## Build and test

    python3 build.py              # writes virtual-lab/cell-3d/index.html
    python3 build.py --artifact   # dist/index.html: one file for a Claude artifact, three.js from a CDN
    python3 test/walk.py phone    # also: desktop, nowebgl
    python3 test/shots.py phone whole golgi closed film8.2   # pictures in shots/

three.js 0.128.0 is shared with the FPLC trainer (`virtual-lab/fplc-3d/three.min.js`), so nothing has to be installed.
The tests need Python with Playwright and a Chrome; `CHROME` can name the program.

## Open points

- The texts are general textbook knowledge, without numbers. **Sources still have to be found and listed** before the page is
  linked for students; `NOTE` in `words.js` says so on the page.
- The film of the nucleus is simplified: sizes, speed, a very short gene, and processing only after copying.
- Shapes, colours, numbers and places are illustrative, and small things are drawn far too large.
- About 1.5 million triangles on a computer and 1 million on a phone. A slow device gets a plainer picture by itself, and at last a
  still one. Not yet tried on a real phone or a real graphics card, only in headless Chrome.
