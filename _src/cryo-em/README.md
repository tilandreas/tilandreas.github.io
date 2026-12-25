# Cryo-EM: freeze a grid

A first-person 3D game about cryo-EM for students who are new to it. This is the sample of the first step,
plunge-freezing. **It is not on the site.** The lab tries it as a private artifact first; `build.py` writes only to
`dist/`, which Git ignores.

## What was agreed with the lab (25 December 2026)

- Style: first-person 3D with fixed places to stand, not free walking. Drag to look, tap to use. Images are flat.
- The machine is of the lab's kind (a Leica GP2-type plunge-freezer) but drawn as a generic one. Processing will follow
  cryoSPARC's order of work without copying its screens.
- Protein: apoferritin. Readers: students who are starting.
- Choices follow the student from step to step. Mistakes are found on the grid, traced to their cause and fixed.
- Many good and bad examples, always marked as simulated or real.
- Still to build once the lab likes the sample: screening, data collection, 2D classification, a short 3D
  reconstruction, model building. Then the door from the EM suite of the lab world.

## Files

- `src/model.js` choices to ice, no drawing. `src/ice.js` the simulated images and the side view of the film.
  `src/scene.js` the room, the places to stand and the movements. `src/app.js` the steps, texts, results and practice.
- `src/particles.png` 16 views computed from PDB 7A4M by `tools/particles.py`.

## Commands

    (cd ../fplc-3d && npm install)      # once: three.js
    python3 build.py
    node test/model.test.js
    node test/play.js desktop           # also phone, calm, no3d; add "shots" for pictures in shots/
    node test/spots.js                  # one picture per place to stand

## Sources and open points

The page's Sources window says what is published, what is simulated and what is illustrative. Keep it true.

- The GP2 manual could not be opened from the build environment. The order of steps comes from a published paper on the
  GP2 (10.1039/d2fd00060a). To check against the manual: which side the paper touches, where the grid box stands, and
  how the ethane temperature is controlled.
- Blot time against ice thickness, the limits for thin and thick, and 8 mg/mL are illustrative.
- No real micrographs yet. Not tried on a real phone.
