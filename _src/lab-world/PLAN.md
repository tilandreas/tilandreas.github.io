# The lab world — plan

A walkable lab where a student moves between benches and learns what happens at each one, before they
stand at the real bench. The FPLC 3D trainer becomes the purification station; `virtual-lab/` becomes
the lab.

**Status: approved on 24 December 2026.** The build follows the order in the table below.

## Decisions already taken

| Question | Answer |
| --- | --- |
| Look | In 3D from behind the student (third person), since 31 December 2026. The flat pixel art seen from above stays as the map view |
| Size | The lab fills the window under the banner, since 25 December 2026, with a button for the full screen. Everything else lies over it |
| Depth of the four new stations, first version | Tour and quiz only: walk up, read what happens there, answer questions |
| First pull request | This plan |
| Cloning methods | Gibson, restriction, Golden Gate |
| Expression hosts | *E. coli* and yeast |
| Methods | General textbook methods for now, not the lab's own protocols |
| Facts | From published manuals and protocols; a number without such a source is marked illustrative |
| The protein in the story | A well-known published protein, never one of the lab's own unpublished targets |

## What it is, and what it is not

It is an original world drawn for this lab, in the walk-and-talk style of old handheld role-playing
games: a floor plan of tiles, a scientist sprite, a dialogue box. Nothing is taken from any published
game — no characters, sprites, tilesets, names, music or sound effects. The art was supplied by the lab or
drawn here to match it.

It is not a game. There are no points, no levels, no failure, no timers. Walking is the index; the
learning sits in the stations. A student who does not want to walk can reach every station from a list.

It does not reproduce instrument software, and it carries no manufacturer logos or styling. Instruments
are generic machines of a type, as in the FPLC trainer.

## The look

- 16 × 16 px tiles, drawn at 2× on a phone and 3× on a desktop. Nearest-neighbour scaling, no blur.
- The style follows sprites the lab supplied on 24 December 2026: dark outlines, cool greys, blue bands, teal
  glass, soft shadows. Two scientists to choose from, each in own clothes and in coat and gloves, and a robot as
  the guide. Machines the lab did not supply are drawn to match.
- Pixel art is kept as text in `_src/lab-world/art/`, palette characters per pixel, so every pixel is reviewable
  in a diff. Up to sixty-two colours, listed in `palette.txt`.
- Header, type and colours follow the site. The lab fills the window under the header; the page title shows while it loads,
  and on the plain page of a browser that cannot draw.

## Controls

- **Phone:** a d-pad under the left thumb and one action button under the right, both at least 44 px;
  also tap a spot on the floor to walk there, and tap a bench to walk up and talk.
- **Keyboard:** arrow keys or WASD to walk, Enter or Space to talk, Escape to close a panel.
- **List:** the button Stations opens a list that names every station and takes the student straight there. The
  world is never a condition for reaching the teaching.
- **What next:** a line at the top left names the next thing to do, the coat or a station, and walks there when pressed.
  It is a signpost, not a score.
- Reduced motion: the camera snaps instead of easing, and idle animation stops.
- In 3D: up and down walk, left and right turn, A and D step aside, a drag looks around, a tap walks there. The 3D view
  needs WebGL; without it, and with reduced motion, the page opens on the map. If the canvas cannot be drawn at all, the list and the station panels still work.

## Accessibility

The canvas is decoration. Every word a student has to read — tour text, questions, answers,
explanations — lives in real HTML over or beside the world, reachable by keyboard and
readable by a screen reader. Nothing is taught only in pixels. The same rule as the FPLC trainer: every
tap on the model can also be made from a list.

## The map

One floor, a corridor spine, rooms off it. Short walks: no station is more than about twenty steps
from the corridor. The student starts in the write-up room, which is where the notebook and the story live.

```
          ┌───────────────┐      ┌───────────────┐
          │   EM suite    │      │   Cold room   │
          │   cryo-EM     │      │   FPLC        │
          └───────┬───────┘      └───────┬───────┘
      ┌───────────┴──────────────────────┴───────────┐
      │                  corridor                    │
      └───┬───────────────┬──────────────┬───────────┘
   ┌──────┴──────┐ ┌──────┴───────┐ ┌────┴─────────┐
   │  Gel room   │ │   Mol-bio    │ │ Growth room  │
   │  SDS-PAGE   │ │   cloning    │ │  expression  │
   └─────────────┘ └──────────────┘ └──────────────┘
                   ┌──────┴───────┐
                   │   Write-up   │  ← start
                   └──────────────┘
```

Furniture a student can talk to: in mol-bio a thermocycler, heat block, agarose tank and a plate
incubator; in the growth room a shaking incubator, flasks, plates and a spectrophotometer; in the cold
room the chromatography system (the existing trainer); in the gel room a casting stand, tank, power
supply and imager; in the EM suite a glow discharger, a plunge-freezer, a grid box and a dewar, with the
microscope visible behind glass and not operable.

Lab coat and gloves hang at the write-up room door, and the guide says why before the student goes in.
Real, short, and the first thing anyone is told on their first day.

## The story

One protein, from gene to structure. Clone it, express it, purify it, check it on a gel, freeze it on a
grid. Each station is one step of that one job, so the student sees why the step exists and not only how
it is done. The notebook in the write-up room records which steps they have been through.

The protein is a well-known published one. The proposal is apoferritin: it is a common test sample for
cryo-EM, so the same protein can be followed all the way to a grid. To be checked against published
sources when the first station is written.

## The stations

Each station in its first version has: a short tour of what happens there and why, and a quiz. Both are
text; nothing is simulated yet.

### 1. Cloning — mol-bio bench *(built: the bench in `src/cloning.js`, this plan's shape changed to a
facing-off scene with three jobs and a Run, at the lab's request; NEB's protocols could not be opened from
the build environment, so the station cites the primary papers instead and says where a number is missing)*

Teaches: getting your gene into a vector, and how the three routes differ.

Tour: what a vector and an insert are, and what "in frame" means. Restriction cloning — cut both with
enzymes that leave non-compatible ends so the insert can only go in one way, ligate, transform. Gibson
and NEBuilder HiFi — fragments share overlapping ends (15–30 bp for fragments over 120 bp, from the NEB
protocol), one enzyme mix chews back, anneals and seals in one tube, no scar and no site needed. Golden
Gate — a type IIS enzyme such as BsaI cuts outside its own recognition site, so the four-base overhang
is yours to choose; cut and ligate cycle in the same tube and the site disappears from the product.
Then: why you choose each one, and the usual reason each fails.

Quiz: 8 questions. Which route for an insert that must carry no scar; why a type IIS enzyme can leave
its site out of the product; what a non-compatible pair of ends buys you; what an overlap is for; why a
negative control plate matters; reading an agarose gel of a digest.

Sources:
- NEBuilder HiFi DNA Assembly Reaction Protocol (NEB #E2621, #E5520, #E2623):
  https://www.neb.com/en/protocols/2014/11/26/nebuilder-hifi-dna-assembly-reaction-protocol
  and the instruction manual, version 6.0_1/26:
  https://www.neb.com/en/-/media/nebus/files/manuals/manuale2621_e5520.pdf
- NEBridge Golden Gate Assembly Kit (BsaI-HF v2) (NEB #E1601), protocol:
  https://www.neb.com/en/protocols/golden-gate-assembly-protocol-for-using-neb-golden-gate-assembly-mix-e1601
  and the instruction manual, version 5.0_6/26:
  https://www.neb.com/-/media/nebus/files/manuals/manuale1601.pdf
- Double Digest Protocol with Standard Restriction Enzymes:
  https://www.neb.com/en/protocols/2021/03/24/double-digest-protocol-with-standard-restriction-enzymes
- Double Digests, and the Traditional Cloning Quick Guide:
  https://www.neb.com/en/tools-and-resources/usage-guidelines/double-digests
  https://www.neb.com/en/tools-and-resources/usage-guidelines/cloning-guide

### 2. Protein expression — growth room *(built: the bench in `src/expression.js`, as a facing-off scene with
three jobs and a Run, like cloning. The lab supplied its own protocol document on 24 December 2026, which settled
the open question of sources: the numbers come from that document and the principles from published papers, and a
third host, HEK293, was added because the document covers it.)*

Teaches: getting the cell to make the protein, in three hosts, and why a lab picks one.

Tour, *E. coli*: a T7 promoter under lac control, a DE3 host carrying T7 polymerase, growth to an
optical density and then induction; what the induction does, and why lowering the temperature after it
often gives soluble protein instead of inclusion bodies. Tour, yeast: selection by drop-out medium — the
plasmid carries the gene for an amino acid the strain cannot make, so only cells that keep the plasmid
grow; a galactose-inducible promoter, carbon source switched to induce; why a eukaryote is chosen for a
protein that needs eukaryotic membranes or modifications. Then: what a test expression looks like, and
why you keep a sample from before induction.

Three jobs, as built: **Choose the host** (*E. coli*, yeast, HEK293, each walked through as cell, switch,
course and fate), **Grow and induce** (transform, starter, expand, induce, harvest, lyse, check before the
column), and **When it does not work** (nine cases from the lab's troubleshooting table, each with the gel,
growth curve or dish that goes with it). Quiz: 8 questions, 3 + 3 + 2.

Sources, as built. The pET manual was not needed in the end: the primary papers carry the same facts, and
the protocol numbers come from the lab's own document.
- Sørensen lab (2026) *Standard protein expression protocols*, 24 December 2026. Every number in the station
  — media, temperatures, optical densities, speeds, volumes, timings — comes from this document and is marked
  with it. It is the one source in the station without a DOI, and the page says so where it is listed.
- *E. coli* and the T7 system: Studier & Moffatt 1986 (10.1016/0022-2836(86)90385-2), Dubendorff & Studier 1991
  (10.1016/0022-2836(91)90856-2), Studier 1991 on T7 lysozyme (10.1016/0022-2836(91)90855-z), Studier 2005 on
  auto-induction (10.1016/j.pep.2005.01.016), Miroux & Walker 1996 (10.1006/jmbi.1996.0399), Rosano & Ceccarelli
  2014 (10.3389/fmicb.2014.00172).
- Folding and solubility: Schein & Noteborn 1988 (10.1038/nbt0388-291), Baneyx & Mujacic 2004 (10.1038/nbt1029),
  Kapust & Waugh 1999 (10.1110/ps.8.8.1668), Kane 1995 (10.1016/0958-1669(95)80082-4).
- Yeast: West, Yocum & Ptashne 1984 (10.1128/mcb.4.11.2467-2478.1984), Gietz & Schiestl 2007 (10.1038/nprot.2007.13).
- Mammalian cells: Wurm 2004 (10.1038/nbt1026), Boussif *et al.* 1995 (10.1073/pnas.92.16.7297), Durocher, Perret
  & Kamen 2002 (10.1093/nar/30.2.e9), Backliwal *et al.* 2008 (10.1093/nar/gkn423).

### 3. Purification — cold room

The existing FPLC 3D trainer, at `virtual-lab/fplc-3d/`. Now a 3D model to explore (its simulated run was removed), sourced to the Cytiva
documents listed in `.claude/CLAUDE.md`. In this pull request series it gains nothing but a door and a
tour beat that says what purification is for and why the cold room is cold.

Done already, so it is the station the world is first built around.

### 4. SDS-PAGE — gel room

Teaches: did we get the protein, is it the right size, and how pure is it.

Tour: why the detergent and the reducing agent make every protein a rod of the same charge per mass, so
the gel sorts by size alone; the stack and the resolve; the ladder; loading, running, staining; reading
a gel — your band, the ladder, what a smear or a doublet usually means; and the honest limit, that a
single band is not proof of a folded protein.

Quiz: 8 questions. What the detergent does; why a reducing agent changes the picture; what the ladder
is for; estimating a size from a gel; what a gel cannot tell you.

Sources: the published manual of a common pre-cast gel system, which decides percentages, buffers and
running conditions. **To be found and listed here before the station is written.** Until then no
percentage or voltage is written.

### 5. Cryo-EM — EM suite

*(Changed at the lab's request on 25 December 2026: this becomes a first-person 3D game on its own page, from freezing
to model building, at `virtual-lab/cryo-em/`, with its sources in `_src/cryo-em/`. The station leads to it. The text below
is the earlier plan.)*

Teaches: how a purified protein becomes a grid, and why the grid is where most projects fail.

Tour: the grid and its holey film; glow discharge to make the surface wettable and why it is done right
before use; applying the sample; blotting away all but a film of liquid, and that the application time,
wait time, blot time, blot force and drain time are all set in software; plunging into liquid ethane
fast enough that the water vitrifies instead of crystallising, and why ice crystals ruin a grid;
clipping and storage under liquid nitrogen; then a short word on what the microscope does with it. The
station stops at the grid; the scope is behind glass.

Quiz: 8 questions. Why glow discharge; why ethane and not nitrogen directly; what vitrified means and
why crystalline ice is fatal; what blot time trades against; why grids are screened before a session.

Sources:
- Vitrobot Mk IV User Manual (Thermo Fisher, PN 103261, Revision D, 23 October 2019):
  https://assets.thermofisher.com/TFS-Assets/MSD/manuals/vitrobot-mk-iv-user-manual-pn103261.pdf
- Published specifications of a common holey grid, and the manual of a common glow discharger. **To be found
  and listed here before the station is written.**

## Keeping the facts honest

The rules already in `.claude/CLAUDE.md` for the FPLC trainer apply unchanged to every station:

- Product and protocol details come from the documents listed above, never from memory. Every paragraph
  carries its `src` (see the README), and a number needs a document, `example` or `lab`.
- Each station ends with the list "Where this comes from": every document it cites, and what the marks mean.
  The list and the marks stay true to each other.
- Where a document cannot be found or opened in full, the item is marked unverified in the page itself,
  the way the size-exclusion elution volumes are in the FPLC trainer — not quietly asserted.
- No manufacturer logos, styling or software screens.

## Technical shape

- One static page, `virtual-lab/lab/`, sources in `_src/lab-world/`, built by `build.py` the way the
  FPLC trainer is. Plain HTML, CSS and JavaScript. No server, no login, no tracking, no framework.
- The site now runs a configured Jekyll build — `_config.yml`, `_layouts/page.html`, `_includes/`,
  `_data/navigation.yml` — and every page carries front matter. Two consequences. `_config.yml` sets no
  `include:`, so `_src/` and `.claude/` stay off the published site. And the built page carries no front
  matter, so Jekyll copies it verbatim as a static file rather than wrapping it in the page layout,
  which is what a full-width canvas needs; it links `assets/css/site.css` and
  `assets/images/favicon.svg` and sets its own header, lower than the site's and in one row, so that as much
  as possible is left for the lab.
- The lab in 3D is WebGL, through three.js; the map, and the benches without 3D, are Canvas 2D. The dialogue, tour and
  quiz are DOM. The map is drawn when something moves. The 3D view is drawn while somebody plays and comes to rest by itself.
- The map is data: a tile grid, a collision layer and a list of talkable objects, in one file per room,
  so a room can be changed without touching the engine.
- Progress is not kept: a reload or a new visit starts from the beginning. Only who goes to another page and comes back
  with the Back button finds it as it was, through `sessionStorage`; the page works when that is refused.
- Links to the FPLC trainer by relative path; the two pages stay independent.

## Testing

Same shape as the FPLC trainer, so the commands stay familiar:

- Node tests for the map and quiz data: every room's exits lead somewhere, no talkable object is walled
  in, every quiz question has exactly one correct answer and an explanation, every number carries a tag.
- A Playwright walk at phone and desktop size: start, reach each station by walking, reach each station
  from the list, open and finish one quiz, check touch targets, check there is no sideways scroll.
- A reduced-motion pass and a no-canvas pass.
- Looked at in a browser before every pull request.

## What counts as done

A station is done when all of these hold. Pre-registered, so the bar does not move while building.

1. Every tour beat is written, and every paragraph carries its `src`.
2. Eight quiz questions, each with one correct answer and an explanation a student can learn from.
3. Reachable by walking **and** from the list, on a phone and on a desktop.
4. Every word readable without the canvas.
5. The list "Where this comes from" is complete and matches the marks.
6. The node tests and the browser walk pass, and the page has been looked at in a browser.
7. No manufacturer logo, styling or software screen anywhere in it.

The world is done when: the six rooms are walkable, the guide explains the controls, all five stations
are reachable both ways, the page works without WebGL and with reduced motion, nothing on it is taken
from any published game, and `virtual-lab.html` links to it.

## Build order

| Part | Contents | State |
| --- | --- | --- |
| 1 | This plan | merged |
| 2 | The world: map, walking, talking, the list, the station panel, the guide; purification wired to the FPLC trainer | merged, live |
| 3 | The lab editor, and the link from `virtual-lab.html` | merged, live |
| 4 | The supplied sprite style, and the cloning bench | merged, live |
| 5 | Protein expression station | merged, live |
| 6 | The lab in 3D (`src/pov.js`, `src/models.js`), with the map as the second view | merged, live |
| 6b | The lab fills the window, and the two benches in 3D (`src/plasmid3d.js`, `src/flask3d.js`) | merged, live |
| 7 | SDS-PAGE station | to do |
| 8 | Cryo-EM station: leads to a 3D walk-through of its own, `virtual-lab/cryo-em/` | merged, live |

One station per session, so each can be read against its sources on its own. Nothing merges to `main`
without the lab's say-so.

## Open points

1. **Sources still to find**, each before its station is written: a pre-cast gel system's manual, holey grid
   specifications and a glow discharger's manual. The expression sources are settled; the pET manual and a
   published yeast protocol are no longer needed, because the lab's own protocol document and the primary
   papers cover that station.
2. **How far cryo-EM goes.** Settled: from the grid to the finished model, on a page of its own.
3. **The room layout** follows a generic institute floor. Photographs of the lab would let the rooms match
   the real one.
4. **Not yet tried on a real phone** — the same open point as the FPLC trainer.
5. **Lab-specific versions.** The expression station now runs on the lab's own protocol document; cloning and
   the rest are still general. If the lab wants its own gel system, strains or buffers in the other stations,
   the texts and sources change, not the world.
6. **The expression station's own protocol document.** It is cited as an internal document with no DOI and no
   public address. If the lab ever publishes it, or wants a different version cited, only `src/expression.json`
   changes.

## Handover

Where things stand on 25 December 2026, at the end of the session that made the lab fill the window and put the two
benches into 3D.

- **`main` is live** and carries the lab world in 3D over the whole window, the cloning bench, the protein expression
  bench, the FPLC trainer and the editor.
- **The protein expression station is merged and live**, published on 24 December 2026, with the bench
  machinery split out into `src/bench.js`. All tests pass; nobody has looked at it on a phone.
- The lab keeps two private pages of its own, updated by hand from this repository with the artifact tools:
  the **lab world preview** (`325fa3a9-567d-423f-822b-4f810e4b8a4d`, built by `python3 build.py --preview`) and
  the **lab editor** (`c8593b31-2c9d-4de3-b6bc-e6fbf622607d`, built by `python3 build.py --editor`). Update both
  after a change, so the lab can try it before it goes live. Both were updated with the lab in 3D.
- **The new look of the site** (25 December 2026) is in the page and in the editor: header, title, type, colours,
  buttons and cards. The texts, the art and what the diagrams show are the same.

- **The 3D view, the lab that fills the window and the two benches in 3D** were built and went live on 25 December 2026,
  in the new look of the site. The lab tried them on a page of their own, "Lab world 3D – preview"
  (`245bb677-a512-45b8-a81f-8e3255ae7c81`), which is no longer needed. The tests have seen all of it only in headless Chrome
  without a graphics card. On a real phone, look at: speed, the thumb controls together with looking around, Android's Back
  button (it should close a text or a bench first), and an iPad, where Full screen only takes the banner away on purpose.

### Starting a session on this

Read `.claude/CLAUDE.md`, then this file, then `README.md` in this folder. Then:

    cd _src/lab-world
    python3 build.py && python3 build.py --editor
    node test/world.test.js && node test/cloning.test.js && node test/expression.test.js && node test/editor.test.js
    python3 test/walk.py desktop        # also phone, calm, nocanvas
    python3 test/pov.py desktop         # also phone, calm, nowebgl
    python3 test/again.py desktop       # what once went wrong; also phone, calm
    python3 test/window.py pov touch    # also pov mouse, map touch, map mouse
    python3 test/monkey.py pov touch    # plays at random; also pov mouse, map touch, map mouse
    python3 test/cloning.py desktop     # also phone, nocanvas
    python3 test/expression.py desktop  # also phone, nocanvas
    python3 test/editor.py desktop      # also phone

The browser tests need Python with Playwright and a Chrome. They are the whole safety net: run them all
before handing anything back.

### The parts still to build

Each is one session's work on its own. None depends on another, so they can be done in any order.

**A. SDS-PAGE station.** Same shape. Detergent and reducing agent, stack and resolve, ladder, staining,
reading a gel, and the honest limit that one band is not a folded protein. **Sources first:** Laemmli's
paper for the discontinuous system, and a published manual for whichever gel system the station describes.
No percentage or voltage until a document carries it.

**B. Cryo-EM station.** Done, in another shape than planned: it leads to a walk-through of its own at
`virtual-lab/cryo-em/`, from the grid to the finished model. Its sources and notes are in `_src/cryo-em/`.

**C. The editor's missing powers.** It moves furniture and edits texts. It cannot move walls or doors,
rename rooms, or draw pixel art, and it does not reach a station's own bench texts. Any of these is a
session of its own. Ask the lab which is actually wanted before building.

**D. A real phone.** Everything is tested in headless Chrome at phone size. Nobody has yet opened either
page on a real phone. This needs the lab, not a session.

### The bench machinery

Done, in the session that built the expression station: the shared half of `src/cloning.js` is now
`src/bench.js` — the canvas and its wipe, the animation loop, the source marks, the quiz, the menu of jobs,
the meter, the banner and the way back. A station module exports `make(bench)` and returns a scene: `height`,
`paint`, `pose`, `start`, `win`, `state` and `panel`, and a painter for the 3D lab (see the README). `src/cloning.js` and `src/expression.js` are each only
their own scene, diagrams and panels. A third station should need no new machinery; if it does, add it to
`bench.js` rather than to one station.

