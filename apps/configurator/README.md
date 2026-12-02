# nutin-configurator - Built with [Nutin](https://nutin.dev)

The project configurator on [nutin.dev](https://www.nutin.dev)'s home page: pick a project type, features and build options, and get the CLI commands (plus a `nutin.config.js` excerpt) to create it.

It's a Nutin widget (`--type widget`): one custom element, `<nutin-configurator>`, in one script, `widget.js`, served from its own origin and embedded cross-origin by the website.

- [Embedding](#embedding)
- [Structure](#structure)
- [Development](#development)
- [Build and size](#build-and-size)
- [Tests](#tests)
- [Deployment](#deployment)

## Embedding

```html
<script src="https://widgets.nutin.dev/configurator/widget.js" defer></script>
<nutin-configurator docs-url="/en"></nutin-configurator>
```

The website loads the script only when a visitor clicks "Customize those commands" (`apps/website/src/app/components/home-configurator/`), and shows its default commands again if it fails to load.

**Attributes**

- `name`: the starting project name. Default: the CLI's own, `my-nutin-app`. "Reset all to defaults" goes back to it.
- `docs-url`: where the docs links point, e.g. `/en` for a page on nutin.dev. Default: `https://www.nutin.dev`.

**Events** (on the element): `ready` once it has rendered, and `error` when it fails to start or a handler throws. Errors never reach the host page's `window.onerror`.

**Theme**: the host page sets these on the element or an ancestor. Each has a light fallback.

- `--nutin-configurator-font`, `-color`: read by the style reset.
- `--nutin-configurator-surface`, `-border`, `-accent`, `-muted`, `-error`, `-code-bg`, `-radius`.
- `--nutin-configurator-color-scheme`: `light` or `dark`, for the native checkboxes, selects and inputs (the reset clears `color-scheme`).

**The host page's side**

- Its CSP lists the widget's URL in `script-src`, and in `connect-src` for the size report (`widget-sizes.json`). The website lists only its path, `https://widgets.nutin.dev/configurator/`, not the whole shared host.
- The elements render in the light DOM, with their styles scoped under the tag. That's how the website can highlight the code blocks with its own PrismJS: the widget ships no highlighter. Each block's `<code>` names its language in `data-language` (`bash` for the commands, `javascript` for the `nutin.config.js` excerpt).

## Structure

- `src/app/model/`: the logic, with no DOM.
    - `cli-options.ts`: the CLI's facts: package managers, project types and surfaces, features and which types refuse them, the name rule, next steps, each type's `nutin.config.js` defaults.
    - `configurator-state.ts`: the visitor's choices, their problems, switching type, resetting a section.
    - `build-commands.ts`: the commands, in the website's "First steps" steps: create, add features (`cd` first), run (`cd` first when there's no feature). Features are `npx @nutin/cli add …` after a `git add -A && git commit` line, because `nutin-add` refuses a fresh project's uncommitted tree.
    - `config-snippet.ts`: the `nutin.config.js` excerpt, with only the keys that differ from the generated file.
    - `summaries.ts`: the choices line under each section's title.
    - `labels.ts`: the configurator's words and docs paths.
    - `sizes.ts`: the size report's data and wording.
- `src/app/components/`
    - `configurator`: the root, which holds the state, read from the attributes.
    - `configurator-form`: three foldable sections (Project, Features, Build options), each with "Reset to defaults", plus "Reset all to defaults". It's rendered once: typing never re-renders it.
    - `configurator-output`: "Create the project", "Add features" (when picked), "Configure the project" (the `nutin.config.js` changes, when any key differs), "Run the project": one code block each, each with a Copy button.
    - `size-report`, `size-report-body`: "What is this widget?": how it's built and embedded, then its size.
- `src/index.html`: a demo host page with a light/dark toggle (not shipped).

## Development

Requires Node.js 24 or later. Run the commands from the monorepo's root with `-w nutin-configurator`, or from this folder.

- `npm run dev`: build and serve the demo page, with live reload.
- `npm run serve`: the same, without live reload.
- `npm run serve:prod`: the production build, with its size report.

All three serve on port **9093**, so they can run next to the website (9090). The port is fixed in `package.json`.

To work on it inside the website, run `npm run serve -w website` and one of the above. A dev build of the website loads `http://127.0.0.1:9093/widget.js`. The size panel needs `serve:prod`, since only a production build writes `widget-sizes.json`.

The dev server sends the same CORS headers as the production nginx, so the website can fetch the widget's files from the other port.

## Build and size

- `npm run build`: build the widget.
- `npm run build:prod`: build it for production, then write `dist/src/widget-sizes.json` (`tools/widget/write-sizes.js`).
- `npm run typecheck`: type-check it without building.
- `npm run validate:widget`: check the production build and print `widget.js`'s size. It fails above `widget.budget` in `nutin.config.js`, which counts the JS and the bundled CSS.

**How the size panel works**

- **The table:** the panel reads `widget-sizes.json`, next to `widget.js`: the Brotli, gzip and minified sizes of `widget.js`, split into JS and CSS.
- **On this page:** what the page actually transferred for `widget.js`, read from Resource Timing. That needs the `Timing-Allow-Origin` header, which this app's `tools/docker/cors.conf` adds. The dev server doesn't send it, so in dev the row says it's not available.
- **When it loads:** only when a visitor opens the panel, so the report isn't part of the widget's own load.

## Tests

- `npm run testin-nutin`: build and run the tests.
- `npm run testin-nutin:coverage`: the same, with coverage. The threshold is 90%.

`src/app/model/cli-options.test.js` checks the configurator's facts against the CLI's own code in `packages/nutin/lib` and its templates. It imports them from the monorepo, so a CLI change that the configurator doesn't follow fails here.

## Deployment

- `npm run docker:build`, `npm run docker:run`: build and run the image.
    - The build context is the monorepo's root, as for the website: `tools/docker/Dockerfile` runs `npm ci` for the workspace, then `build:prod`.
    - The image serves `widget.js`, its files and `/health` on port 9093, with CORS, CORP and `Timing-Allow-Origin`.
    - Anything else gets a 404, including the demo page.
- `.github/workflows/deploy-configurator.yml` deploys on a push to `main` that changes this folder.
    - It runs the tests and `validate:widget`, then builds the image and deploys it straight to production.
    - `.github/workflows/stacks/configurator.yml` routes `widgets.nutin.dev/configurator/*` to it, stripping the `/configurator` prefix.
- **Order:** deploy the widget before a website release that embeds a new version of it. Until it's live, the website shows its default commands with a "Couldn't load" note.
