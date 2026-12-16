# Adding a project page

1. Create `site/projects/<project-name>/index.html`. Copying the Insusty page
   is the quickest start: it already has the header with the site menu
   (Research, Blog, Projects), the footer, skip link and stylesheet links
   (`site.css` and `type.css` first, `identity.css` last). Rewrite its
   [link-preview tags](architecture.md#link-previews) for the new page.
2. Keep every link and asset path relative to the page, e.g.
   `../../assets/css/site.css`, `../../` for the home page and `../` for the
   Projects page.
3. Add a card for it to the `#projects` list in `site/projects/index.html`:
   its title link has `class="card-link"`, which makes the whole card the link,
   so any other link needs the card's status line
   ([pages.md](pages.md#projects)); a `.project-thumb` preview image has `alt=""`.
   If it becomes the newest project, also update the Projects card under
   "Where to go next" on the home page.
4. Put images in `site/assets/img/`. Draw diagrams as SVG with their own light
   and dark styles, and describe them in the page text too.
5. Run `tools/check.sh` and preview with `tools/serve.sh`.

The tests fail if the new page is missing from the Projects page list, has no
link back to it, lacks the site menu, links to a file that does not exist, or
loads anything from another origin.
