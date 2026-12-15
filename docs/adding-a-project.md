# Adding a project page

1. Create `site/projects/<project-name>/index.html`. Copying the Insusty page
   is the quickest start: it already has the header, footer, skip link and
   stylesheet links (`site.css` and `type.css` first, `identity.css` last).
2. Keep every link and asset path relative to the page, e.g.
   `../../assets/css/site.css` and `../../` for the home page.
3. Add a card for it to the `#projects` list in `site/index.html`: its title
   link has `class="card-link"`, which makes the whole card the link, so the
   card holds no other link; a `.project-thumb` preview image has `alt=""`.
4. Put images in `site/assets/img/`. Draw diagrams as SVG with their own light
   and dark styles, and describe them in the page text too.
5. Run `tools/check.sh` and preview with `tools/serve.sh`.

The tests fail if the new page is missing from the home page list, has no
link back home, links to a file that does not exist, or loads anything from
another origin.
