# Cryo-EM: from grid to map

A first-person 3D walk-through of cryo-EM for students who are new to it. This is a sample with six
scenes: freezing, clipping and loading, screening, data collection, 2D classification, the 3D map. **It is not on the site.** The lab tries it as a private artifact first; `build.py` writes only to
`dist/`, which Git ignores.

## What was agreed with the lab (25 December 2026)

- Style: first-person 3D with fixed places to stand, not free walking. Drag to look, tap to use. Images are flat.
- The machine is of the lab's kind (a Leica GP2-type plunge-freezer) but drawn as a generic one. Processing will follow
  cryoSPARC's order of work without copying its screens.
- Protein: apoferritin. Readers: students who are starting.
- **The student chooses nothing** (decided after the first version, which had choices and faults to diagnose). The page
  guides them through one standard protocol, with good and bad examples.
- **Nothing scrolls on a phone, and there is little text** (third version). A robot explains one thing at a time in a
  speech bubble, labels sit on the things themselves, and pictures come as cards. Keep a bubble under about 90
  characters. `test/fit.js` fails when anything is cut off or needs scrolling.
- Many good and bad examples, always marked as simulated or real.
- Still to build, each as a scene: a line in `SCENES` and its steps in `TOUR` with the next number as `ch`, and the menu follows: model
  building. Then the door from the EM suite of the lab world.

## Files

- `src/model.js` the settings of the protocol and the thickness of the film. `src/ice.js` the simulated images and the side view of the film.
  `src/scene.js` the room, the places to stand and the movements. `src/app.js` the steps as short beats (`TOUR`), and the ice examples.
- `src/dive.js` the zoom from the whole grid to a square, a hole and an image. The places where one picture sits in the
  next (`DOWN`) follow the drawings in `ice.js`: change one and the other has to follow.
- `src/classes.js` the 2D classification. Boxes and averages are really computed; the sorting is acted out.
  `src/classes.png` 14 sharper views of 7A4M, made by `tools/classes.py`.
- `src/map.js` the 3D map; `src/maps.bin` its surface at 16, 7, 5 and 3 Å for one copy, made by `tools/maps.py`;
  `src/classes.json` the direction of each class view, made by `tools/classes.py`.
- `src/particles.png` 16 views computed from PDB 7A4M by `tools/particles.py`.

## Commands

    (cd ../fplc-3d && npm install)      # once: three.js
    python3 build.py
    node test/model.test.js
    node test/play.js desktop           # also phone, calm, no3d; add "shots" for pictures in shots/
    node test/fit.js                    # every beat at ten screen sizes, fast
    node test/spots.js                  # one picture per place to stand

## Sources and open points

The page's Sources window says what is published, what is simulated and what is illustrative. Keep it true.

- The GP2 manual could not be opened from the build environment. The order of steps comes from a published paper on the
  GP2 (10.1039/d2fd00060a). To check against the manual: which side the paper touches, where the grid box stands, and
  how the ethane temperature is controlled.
- Freezing: Haynes and others (10.1016/j.jsb.2024.108068), who optimised apoferritin on a Leica GP2: 4 °C, 95 % humidity,
  3 µL, about 8.5 mg/mL, 6 s blot, 90 s glow discharge used within 20 minutes. Their glow discharge is for their
  instrument. Handling, ethane and warnings: Passmore & Russo (10.1016/bs.mie.2016.04.011).
- Screening is for the lab's Glacios: Sawh-Gopal and others (10.3791/66007), table 1 for a Glacios with a Falcon 3EC:
  ×210 grid, ×2600 square, ×6700 hole, ×120 000 image, 2.5 µm defocus; 3 to 5 squares and holes; about 6 hours for 12
  grids, automatic. Apoferritin on a Glacios: Hamdi and others (10.1371/journal.pone.0232540). The lab's camera and
  software are not known yet: the magnifications (`MAG` in `src/dive.js`) may differ.
- Clipping and loading: Franken and others (10.1016/j.xpro.2022.101696), steps 40 to 44 and 63 to 64: C-clips into the
  tools first (the lab confirmed this order), cool down, ring-grid-C-clip sandwich, turn over to check, cassette into the NanoCab, dock. How grids must sit in
  the cassette is common practice and marked as not checked. The lab says C-ring and clipper, so the page does too. The nine movements are `gear` in `src/scene.js`, in order;
  each beat knows how many are done, so Back and the menu can put the room in the right state.
- The screening program is made up, on purpose: no copy of EPU, SerialEM or Leginon. Its five tools (Atlas, Height, Holes,
  Focus, Image) and what they do follow the Glacios protocol above: height by tilting the stage, automatic hole finding,
  focusing beside the target. A beat uses it with `tool`, `click`, `marks` and `st`. If the lab says which program it
  uses, the names of the tools can follow that program.
- Data collection: Hamdi and others (10.1371/journal.pone.0232540), apoferritin on a Glacios with a Falcon 3EC: 150 000×,
  0.96 Å pixels, 28 e/Å², 30 frames, −0.8 to −1.6 µm, 300 movies in under 12 hours, 211 177 proteins picked, 2.7 Å. Beam on
  the hole and checks every 20 to 30 holes: Passmore & Russo. The lab is finding out which program it uses: then change
  `SETS` in `src/app.js` (the tools of scenes 3 and 4) and the bubbles that name a tool.
- 2D classification: the order of work of cryoSPARC in Fromm and others (10.1107/S2059798326006327), apoferritin frozen on a
  GP2 and collected on a Glacios: motion correction and defocus, bad movies out, picking, extraction, 2D classification;
  750 421 proteins in, 693 767 kept. A box twice as wide as the protein: Hamdi (256 pixels of 0.96 Å). Many different
  views: Passmore & Russo. The program is the made-up one again, not a copy of cryoSPARC's screens.
- The 3D map: calculated from 7A4M, not from the simulated pictures. A first map, refinement in rounds, symmetry (24 copies)
  and two half maps compared at 0.143 with 2.7 Å: Hamdi and others. That the pictures find their direction is acted out;
  the class pictures do stand in the directions they were calculated from.
- If the lab sends its own numbers, change `PROTOCOL` in `src/model.js`, the bubbles in `src/app.js` and the Sources window.
- Blot time against ice thickness and the amount of protein are illustrative.
- No real micrographs yet. Not tried on a real phone.
