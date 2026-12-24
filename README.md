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

## Common changes

- **Text:** edit the page's HTML file.
- **Contact details:** edit `_includes/contact.html`.
- **Colours:** edit the variables at the top of `assets/css/site.css`.
- **Pictures:** put the file in `assets/images/`, with a lower-case name and hyphens (`research-gene-therapy.jpg`).
- **New research topic:** copy a `<div class="feature">` block in `research.html`.
- **New person:** copy the `<div class="feature person">` block in `about.html`.
- **New virtual lab tool:** copy a `<div class="resource">` block in `virtual-lab.html`.
- **New page:** copy `virtual-lab.html`, change its settings and content, and add a line to `_data/navigation.yml`.
