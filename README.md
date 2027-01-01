# Days Run Away

Steve Cassidy's personal blog, built as a static site with [Eleventy](https://www.11ty.dev/).

## Develop

Requires Node.js 22.15 or newer.

```sh
npm ci
npm start
```

The development server watches the content and templates. To create a production build in `_site`, run:

```sh
npm run build
npm run verify
```

## Content

- Published posts live in `src/posts/*.md`.
- Standalone pages live at the top level of `src`.
- Layouts are in `src/includes`; global metadata is in `src/data`.
- Static assets retain their public paths under `src/assets` and `src/wp-content`.
- Existing posts have explicit `permalink` values to preserve their legacy URLs.
- `_drafts` and untracked Jekyll files are not included in the Eleventy build. This leaves the unfinished 2019 post and the portfolio placeholder untouched.

The initial layouts and `src/assets/css/main.css` provide a small default theme. They can be replaced independently when an Eleventy theme is selected.

## Deployment

`.github/workflows/eleventy.yml` builds and verifies the site on pushes and pull requests. Pushes to `master` also deploy `_site` to the existing web server using the repository's SSH secrets.
