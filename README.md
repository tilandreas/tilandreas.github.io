# Sørensen lab website

The source of [soerensenlab.com](https://soerensenlab.com), served by GitHub Pages.
It is plain HTML, CSS and JavaScript. GitHub Pages runs [Jekyll](https://jekyllrb.com) on every push to `main`,
which wraps each page in the shared header, menu and footer.

## Layout

```
index.html            landing page: full-screen picture, click to open the menu
research.html
virtual-lab.html
about.html            people
_config.yml           site title and copyright year
_data/navigation.yml  the menu
_layouts/base.html    the <head> of every page
_layouts/page.html    header, heading and footer of every page but the landing page
_includes/contact.html  contact details, shown at the bottom of About us
assets/
  css/site.css        colours and styles for every page
  css/landing.css     extra styles for index.html only
  js/landing.js       opens the landing menu and plays the animation
  fonts/              Outfit, with its licence
  images/             pictures and the favicon
  video/              the landing animation, in two formats
skerry-flight/        a flight simulator, copied from its own repository; reached by direct link only
CNAME                 the custom domain; GitHub Pages needs it here in the root
Gemfile               the Jekyll version for previewing locally
```

The pages stay in the root because their file names are their web addresses.
Each page starts with a few settings between `---` lines (title, description, class), followed by its content.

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

## Common changes

- **Text:** edit the page's HTML file.
- **Contact details:** edit `_includes/contact.html`.
- **Colours:** edit the variables at the top of `assets/css/site.css`.
- **Pictures:** put the file in `assets/images/`, with a lower-case name and hyphens (`research-gene-therapy.jpg`).
- **New research topic:** copy a `<div class="feature">` block in `research.html`.
- **New person:** copy the `<div class="feature person">` block in `about.html`.
- **New virtual lab tool:** copy a `<div class="resource">` block in `virtual-lab.html`.
- **New page:** copy `virtual-lab.html`, change its settings and content, and add a line to `_data/navigation.yml`.
