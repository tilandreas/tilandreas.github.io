# Sørensen lab website

The source of [soerensenlab.com](https://soerensenlab.com), served by GitHub Pages.
Plain HTML, CSS and JavaScript: there is no build step, and what is in this repository is what gets published.

## Layout

```
index.html        landing page: full-screen picture, click to open the menu
mission.html
research.html
resources.html
about.html        people, and contact details in the footer
CNAME             the custom domain; GitHub Pages needs it here in the root
assets/
  css/site.css    colours, header, footer and styles for every page
  css/landing.css extra styles for index.html only
  js/landing.js   opens the landing menu and plays the animation
  fonts/          Outfit, with its licence
  images/         pictures and the favicon
```

The pages stay in the root because their file names are their web addresses.

## Preview locally

```
python3 -m http.server
```

Then open <http://localhost:8000>.

## Common changes

- **Colours:** edit the variables at the top of `assets/css/site.css`.
- **Text:** edit the page's HTML file.
- **Pictures:** put the file in `assets/images/`, with a lower-case name and hyphens (`research-gene-therapy.jpg`).
- **New research topic:** copy a `<div class="feature">` block in `research.html`.
- **New person:** copy the `<div class="feature person">` block in `about.html`.
- **New page:** copy `resources.html`, change its title, content and the class on `<div class="page …">`,
  and move `aria-current="page"` to its own menu link. The menu is repeated in every page,
  so add the new link to all of them, `index.html` included.
