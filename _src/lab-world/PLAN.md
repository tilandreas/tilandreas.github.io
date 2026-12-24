# The lab world — plan

A walkable lab where a student moves between benches and learns what happens at each one, before they
stand at the real bench. The FPLC 3D trainer becomes the purification station; `virtual-lab/` becomes
the lab.

This document is the plan only. No code is written until it is approved.

## Decisions already taken

| Question | Answer |
| --- | --- |
| Look | Flat pixel art, seen from above |
| Depth of the four new stations, first version | Tour and quiz only: walk up, read what happens there, answer questions |
| First pull request | This plan |
| Cloning methods | Gibson, restriction, Golden Gate |
| Expression hosts | *E. coli* and yeast |

## What it is, and what it is not

It is an original world drawn for this lab, in the walk-and-talk style of old handheld role-playing
games: a floor plan of tiles, a scientist sprite, a dialogue box. Nothing is taken from any published
game — no characters, sprites, tilesets, names, music or sound effects. The art is drawn here, from a
palette taken from the site.

It is not a game. There are no points, no levels, no failure, no timers. Walking is the index; the
learning sits in the stations. A student who does not want to walk can reach every station from a list.

It does not reproduce instrument software, and it carries no manufacturer logos or styling. Instruments
are generic machines of a type, as in the FPLC trainer.

## The look

- 16 × 16 px tiles, drawn at 2× on a phone and 3× on a desktop. Nearest-neighbour scaling, no blur.
- One tileset and two character sprites: the student, and one guide who explains how to move. Four
  facing directions, two walk frames each.
- Palette taken from the site's own variables in `assets/css/site.css`: `--navy #0c2f38`,
  `--teal #0b5a6e`, `--link #0b7485`, `--gold #e3b341`, `--ink #16242e`, `--ink-soft #51606b`,
  `--line #cbd5da`, `--bg-pale #f4f7f8`, `--bg-mist #e7edf0`, plus a small number of added tints for
  steel, glass, agar and flame. Sixteen colours in all, listed in one place.
- Pixel art is authored as text in `_src/lab-world/art/` — palette indices per tile, one file per sheet —
  so every pixel is reviewable in a diff and no binary blob enters the repository without a source. The
  build turns those files into the sheet the page draws. Slower to author than a PNG; worth it for a
  public teaching repository.
- Page title and the gold rule under it follow the site. The world sits in a frame on the page, not
  full-bleed.

## Controls

- **Phone:** a d-pad under the left thumb and one action button under the right, both at least 44 px;
  also tap a spot on the floor to walk there, and tap a bench to walk up and talk.
- **Keyboard:** arrow keys or WASD to walk, Enter or Space to talk, Escape to close a panel.
- **List:** a "Go to a station" list under the world names every station and opens it directly. The
  world is never a condition for reaching the teaching.
- Reduced motion: the camera snaps instead of easing, and idle animation stops.
- No WebGL. If the canvas cannot be drawn at all, the list and the station panels still work.

## Accessibility

The canvas is decoration. Every word a student has to read — tour text, questions, answers,
explanations — lives in real HTML in the panel beneath or beside the world, reachable by keyboard and
readable by a screen reader. Nothing is taught only in pixels. The same rule as the FPLC trainer: every
tap on the model can also be made from a list.

## The map

One floor, a corridor spine, rooms off it. Short walks: no room is more than about fifteen steps from
the corridor. The student starts in the write-up room, which is where the notebook and the story live.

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

Whether the protein is one of the lab's own targets or a generic one is an open question below.

## The stations

Each station in its first version has: a short tour of what happens there and why, and a quiz. Both are
text; nothing is simulated yet.

### 1. Cloning — mol-bio bench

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

### 2. Protein expression — growth room

Teaches: getting the cell to make the protein, in two hosts, and why a lab picks one.

Tour, *E. coli*: a T7 promoter under lac control, a DE3 host carrying T7 polymerase, growth to an
optical density and then induction; what the induction does, and why lowering the temperature after it
often gives soluble protein instead of inclusion bodies. Tour, yeast: selection by drop-out medium — the
plasmid carries the gene for an amino acid the strain cannot make, so only cells that keep the plasmid
grow; a galactose-inducible promoter, carbon source switched to induce; why a eukaryote is chosen for a
protein that needs eukaryotic membranes or modifications. Then: what a test expression looks like, and
why you keep a sample from before induction.

Quiz: 8 questions. Why drop-out medium selects; what the carbon switch does; why induce at low
temperature; which host for a glycosylated or membrane protein; what the uninduced sample is for.

Sources:
- Novagen pET System Manual (TB055). The station's *E. coli* facts come from this manual. **The
  canonical publisher's copy still has to be found** — the copies that turn up in search are university
  mirrors, and this plan does not cite a mirror as the source. Open point below.
- The lab's own yeast protocol, for the drop-out media and the galactose induction. **Not yet supplied**;
  until it is, every yeast number is marked illustrative and no medium composition is stated.

### 3. Purification — cold room

The existing FPLC 3D trainer, at `virtual-lab/fplc-3d/`. Already built, already sourced to the Cytiva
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

Sources: **the lab's own gel system**, which decides percentages, buffers and running conditions. Not
yet known — see the questions below. Until it is supplied no percentage or voltage is written.

### 5. Cryo-EM — EM suite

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
- Grid specifications from the manufacturer of the grids the lab actually uses. **To be supplied.**
- The glow discharger's own manual, likewise. **To be supplied.**

## Keeping the facts honest

The rules already in `.claude/CLAUDE.md` for the FPLC trainer apply unchanged to every station:

- Product and protocol details come from the documents listed above, never from memory. Every number in
  a tour or a quiz answer carries `[src]` with its document, or `[ill]` for illustrative.
- Each station page ends with an "About this station and its numbers" section listing what is sourced,
  what is illustrative and what is not simulated. The section and the tags stay true to each other.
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
  `assets/images/favicon.svg` and sets its own header so the site's sticky header does not fight the
  world.
- Canvas 2D for the world; the dialogue, tour and quiz are DOM. Render on demand — the canvas redraws
  when something moves, not on a loop.
- The map is data: a tile grid, a collision layer and a list of talkable objects, in one file per room,
  so a room can be changed without touching the engine.
- Progress is kept in `localStorage` and the page works when it is empty or refused.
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

1. Every tour beat is written, and every factual claim in it carries `[src]` with a listed document, or
   `[ill]`.
2. Eight quiz questions, each with one correct answer and an explanation a student can learn from.
3. Reachable by walking **and** from the list, on a phone and on a desktop.
4. Every word readable without the canvas.
5. The "About this station and its numbers" section is complete and matches the tags.
6. The node tests and the browser walk pass, and the page has been looked at in a browser.
7. No manufacturer logo, styling or software screen anywhere in it.

The world is done when: the six rooms are walkable, the guide explains the controls, all five stations
are reachable both ways, the page works without WebGL and with reduced motion, nothing on it is taken
from any published game, and `virtual-lab.html` links to it.

## Build order

| Pull request | Contents |
| --- | --- |
| 1 | This plan |
| 2 | The world: map, walking, talking, the list, the station panel, the guide; purification wired to the FPLC trainer; the other four rooms walkable with a "coming" note |
| 3 | Cloning station |
| 4 | Protein expression station |
| 5 | SDS-PAGE station |
| 6 | Cryo-EM station |
| 7 | Link from `virtual-lab.html`, which already has three empty resource blocks waiting |

One technique per pull request, so each can be read against its sources on its own. Nothing merges to
`main` without review.

## Open points and questions

1. **The gel system.** Which rig, which gels, home-poured or pre-cast, and which buffer. The SDS-PAGE
   station cannot be written without it.
2. **The yeast protocol.** The lab's own written protocol for the drop-out media and the galactose
   induction, as a document the station can cite.
3. **The *E. coli* system.** Which vector family and strain the students will actually use, and the
   canonical publisher's copy of its manual.
4. **How far cryo-EM goes.** Grid preparation only, as planned here, or also screening and a word on
   data collection.
5. **The protein in the story.** A generic protein, a published structure, or one of the lab's own
   targets. Recommendation: not an unpublished target — this is a public repository on a public site, and
   a teaching tool should not be where a project is first described. A published protein teaches the same
   steps and can be shown in full.
6. **The room layout** follows a generic institute floor. Photographs of the lab would let the rooms
   match the real one, as would the FPLC trainer's instrument layout.
7. **Not yet tried on a real phone** — the same open point as the FPLC trainer.
8. **The FPLC trainer's pull request needs rebasing.** It was branched before the site was restructured.
   Its built page links `../../site.css` and `../../favicon.svg`, which are now `assets/css/site.css` and
   `assets/images/favicon.svg`, so the trainer would load unstyled; and the project notes in
   `.claude/CLAUDE.md` still describe plain root pages with inline styles and a default Jekyll build. The
   fix is small — repoint two paths in `_src/fplc-3d/build.py`, rebuild, rewrite those notes, rerun
   the tests — but it has to happen before that branch merges, and before this world links to the
   trainer.

## Handover

Where things stand on 24 December 2026, for whoever picks this up next.

- **`main` is at `1602648`** — the configured Jekyll site: `_config.yml`, `_layouts/page.html`,
  `_includes/`, `_data/navigation.yml`, assets under `assets/`, and the pages `index.html`,
  `about.html`, `research.html`, `virtual-lab.html`. There is no `.claude/CLAUDE.md` on `main`, so a
  session opened there starts with no project notes.
- **Pull request #1**, branch `virtual-lab-fplc-3d`, adds the FPLC 3D trainer: the built page and
  `three.min.js` under `virtual-lab/fplc-3d/`, its sources under `_src/fplc-3d/`, and
  `.claude/CLAUDE.md`. Branched from `7135af4`, before the restructure. Git calls it clean because it
  only adds files, but it is broken against the current site — see task 1.
- **Pull request #2**, branch `lab-world-plan`, is this plan. One file, no code.

### Task 1 — repair pull request #1 before it merges

1. If the clone is shallow, `git fetch --unshallow origin main` first, then rebase
   `virtual-lab-fplc-3d` onto `main`.
2. In `_src/fplc-3d/build.py`, in the site build's substitution table (not the `--artifact` one),
   repoint the two moved assets: `../../site.css` becomes `../../assets/css/site.css`, and
   `../../favicon.svg` becomes `../../assets/images/favicon.svg`. The brand link `../../index.html` is
   still right.
3. Rebuild — `cd _src/fplc-3d && npm install && python3 build.py`. Never edit
   `virtual-lab/fplc-3d/index.html` by hand.
4. Confirm the built page still carries no YAML front matter, so Jekyll copies it verbatim as a static
   file instead of wrapping a whole document inside `_layouts/page.html`.
5. Rewrite `.claude/CLAUDE.md`. Keep the trainer's rules, its three Cytiva sources, its unverified items
   and its open points. Replace what the restructure made untrue: the site is no longer plain root pages
   with inline styles and a default Jekyll build; the colours are now CSS variables in
   `assets/css/site.css`, where `--teal` is `#0b5a6e` and `#0b7485` is `--link`; and `resources.html` is
   now `virtual-lab.html`.
6. Rerun everything before the pull request: `node test/engine.test.js && node test/method.test.js`,
   then `python3 test/walk.py` for each of `phone affinityPump`, `phone sec`, `desktop affinityPump`,
   `desktop sec`, then `python3 test/extra.py`. Then look at the page in a browser.

### Then

The build order table above, one pull request at a time. Two gates, both deliberate: the world is not
started until this plan is approved, and a station is not started until the document its facts depend on
has arrived. The seven open points are the list of what is still missing.
