# priyank.is-a.dev

My personal site: one page, one screen per project, each with its own drawing.

## Structure

- `src/content.ts` holds the words, `src/render.ts` turns them into the page at build time.
- `src/scenes/` has one drawing per project.
- `src/field/` draws the moving light behind the page, with WebGL2. The page works without it.
- `src/main.ts` runs scrolling, the menu, and Back and Forward.
- `public/` holds the CNAME, icons and social image.

## Develop

```bash
npm install
npm run dev
```

`npm run build` writes the site to `dist/`. Pushing to `main` deploys it to GitHub Pages.
