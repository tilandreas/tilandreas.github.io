# Sørensen lab website

The source of [soerensenlab.com](https://soerensenlab.com), served by GitHub Pages.
It is plain HTML, CSS and JavaScript. GitHub Pages runs [Jekyll](https://jekyllrb.com) on every push to `main`,
which wraps each page in the shared header, menu and footer.

## Layout

```
index.html            landing page: the lab's name and one picture; a click opens the menu
research.html
virtual-lab.html
about.html            people
_config.yml           site title and copyright year
_data/navigation.yml  the menu, on the landing page and on top of the other pages
_data/contact.yml     the contact details on About us
_layouts/base.html    the <head> of every page
_layouts/page.html    puts header, page title, content and footer together
_includes/            the header, the footer and the contact block
assets/
  css/site.css        the styles of all pages; for the virtual lab tools the fonts and the base
  js/landing.js       the landing page: draws the virus and the noise, opens the menu
  models/             the virus on the landing page, as a small 3D model
  fonts/              Archivo, with its licence; Outfit only until the last tool has moved to Archivo
  images/             pictures and the favicon
_src/                 sources, not published: the two virtual lab tools, and how the structures are drawn
virtual-lab/          the two tools, built from _src/
skerry-flight/        a flight simulator, copied from its own repository; reached by direct link only
CNAME                 the custom domain; GitHub Pages needs it here in the root
Gemfile               the Jekyll version for previewing locally
```

The pages stay in the root because their file names are their web addresses.
Each page starts with a few settings between `---` lines (title, description, intro, class), followed by its content.

## Preview locally

This needs [Ruby](https://www.ruby-lang.org) with Bundler.

```
bundle install            # the first time only
bundle exec jekyll serve
```

Then open <http://localhost:4000>.

## Asking Claude for a change

Start a Claude Code session on this repository and say what you want. The project notes in `.claude/CLAUDE.md`
load by themselves, so there is nothing to paste and nothing to explain about how the site is built.

What a session will do, without being told:

- work on a branch, never straight on `main`;
- run the tests of whatever it touched, and look at the page in a browser;
- open a pull request and **ask before publishing**, because merging into `main` puts it on the live site.

Useful things to say:

- *"Add a person to About us: name, title, and this photo."*
- *"Change the Research page: replace the gene therapy paragraph with this text."*
- *"Read `_src/lab-world/PLAN.md` and do part B."* — the lab world is planned in parts, one session each.
- *"Here are changes from the lab editor: ..."* — paste what the editor's Copy my changes gives you.
- *"Publish it"* or *"Don't publish yet"* — the session holds until you say.

Bring the documents with you. Anything with a number in it — a protocol, a manual, a specification — has to
come from a source the session can read, so paste the figures or attach the file. Manufacturer sites often
refuse automated readers, so a link alone may not be enough.

If the thread is a plain chat with no access to this repository, it cannot change the site. Give it the
address `github.com/tilandreas/tilandreas.github.io` and ask it to work there, or bring its answer back to a
session that has the repository.

## The look

- The landing page shows the lab's name and one picture, nothing else: a virus coming out of the noise of an electron microscope. A click clears
  the noise, the virus turns in 3D, and the menu appears. The other pages have one job each and share a header and a footer.
- Grey (`#cfcfcc`, the grey of an electron micrograph) is the ground of every picture, paper white is for reading, black for the virtual lab
  and the footer.
- One accent colour, blue (`#2f4bff`), marks the part being studied in the structures, and on the page the links to a tool, the menu entry under
  the mouse and the keyboard focus. Use it for nothing else. On grey it is only strong enough for large text.
- Headlines are set in the wide cut of Archivo, text in the normal one. No capitals, frames, shadows or round pictures.
- A structure has a caption that says whose it is: "Structure by ...", the paper, and the entry in the Protein Data Bank. The credit for the picture
  on the landing page stands in the last caption of the Research page.

## Common changes

- **Text:** edit the page's HTML file.
- **Contact details:** in `_data/contact.yml`, take away the `#` before a line and change the words. Until then About us shows no contact block.
- **Colours:** edit the variables at the top of `assets/css/site.css`. The FPLC trainer has its own set in `_src/fplc-3d/src/page.html`. The grey
  also stands in `assets/js/landing.js`, `index.html`, `_layouts/base.html`, `_src/lab-world/src/page.html`, `_src/fplc-3d/build.py` and in the
  picture `landing-still.webp`. For the accent see `_src/pictures/README.md`.
- **Pictures:** put the file in `assets/images/`, with a lower-case name and hyphens. The structures are drawn by the scripts in `_src/pictures/`,
  each in two sizes: the second file name ends in `-small`.
- **Photo of a person:** in `about.html`, put `<img src="assets/images/person-name.jpg" width="800" height="1000" alt="">` in place of the word
  "Photo". The frame is 4 wide and 5 high.
- **New research topic:** copy a `<section class="topic left">` or `right` block in `research.html` and give it its own `id`. Change the picture in
  `src` and in both places of `srcset` (or delete `srcset` and `sizes`), and set its `width` and `height`. It needs a transparent background.
- **New person:** copy the `<article class="person">` block in `about.html`.
- **New virtual lab tool:** copy an `<article class="bench">` block in `virtual-lab.html`. Its picture is 4 wide and 3 high (1440 by 1080).
- **Menu:** edit `_data/navigation.yml`. An entry with `landing_only` shows on the landing page alone. An entry with `file` shows up by itself as
  soon as that file is on the site: the 3D cell waits there.
- **New page:** copy `about.html`, delete the lines `class` and `contact`, change the title and the intro, and put the content in
  `<div class="text">`. Then add a line to `_data/navigation.yml`.
