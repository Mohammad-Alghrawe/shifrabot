site/ = the website around the app (published at the root of the site)

The landing page (English + Arabic) and the build pages:
  index.html  ar.html  landing.css  fonts/  img/landing/   landing page, from the design export
                                                           (made with a converter: no JavaScript,
                                                           no inline styles, one class per style)
  build.html  build-ar.html  build.css  style.css  favicon.svg   build pages
  img/        (later: img/build/01-parts.jpg ... when the photos are ready)

Rules (the CSP enforces them):
  - no JavaScript in these pages
  - no <style> blocks and no style="..." : all styling goes in the .css files

web-edition/  is added to the app at /app/ by tools/build-pages.py. Do not move it.

What tools/build-pages.py does on GitHub:
  - replaces {{VERSION}} with the version in VERSION
  - replaces github.com/OWNER/ with the real owner of the repository
  - stops if a page links to shifrabot.com: that domain is not ours
  - links to downloads/....zip become the latest GitHub Release
