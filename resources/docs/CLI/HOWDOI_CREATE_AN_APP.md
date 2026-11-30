# How do I create an app?

```bash
nutin-new                # asks for the project's name and package manager
nutin-new my-app         # asks for the package manager
nutin-new my-app -p pnpm # asks nothing
```

The project is created in a new `my-app` folder in the current directory. The command stops if that folder already exists.

## Project types

`--type` picks what the project is. It's fixed at creation.

| Type | What it is | Guide |
|---|---|---|
| `webapp` *(default)* | A single-page app: router, views, i18n, SEO prerendering, a dev server | this page |
| `extension` | A Chrome and Firefox extension: the app is its side panel or popup (`--surface side-panel\|popup`, asked when omitted) | [How do I create a browser extension?](./HOWDOI_CREATE_A_BROWSER_EXTENSION.md) |
| `widget` | Custom elements other sites embed with one script (`widget.js`) | [How do I create a widget?](./HOWDOI_CREATE_A_WIDGET.md) |

```bash
nutin-new my-app                                  # a web app
nutin-new my-extension --type extension --surface popup
nutin-new my-widget --type widget
```

Every type uses the same components, services, templates and tests. A type only gets the code it uses: an extension or a widget has no router, views, i18n or SEO.

## Options

| Option | Does |
|---|---|
| `[projectName]` | The project's folder and `package.json` name: lowercase letters, numbers, `-` and `_`. Asked if omitted (default `my-nutin-app`) |
| `-p, --package-manager <manager>` | `npm`, `yarn`, `pnpm` or `bun`. Asked if omitted (default `npm`) |
| `--type <type>` | `webapp` (the default), `extension` or `widget`: see [Project types](#project-types) |
| `--surface <surface>` | With `--type extension`: the extension shows the app in the `side-panel` or a `popup`. Asked if omitted |
| `--js-only` | A plain JavaScript project. TypeScript is the default |
| `--extension [surface]` | Deprecated: same as `--type extension [--surface <surface>]` |

`--js-only` and `--type` are fixed at creation: they can't be switched later.

## What it does

1. Generates the project from Nutin's templates: your app's starter files (`src/app/`), Nutin's source (`src/core/`), the tooling (`tools/`), `nutin.config.js`, and the docs (`README.md`, `GETTING_STARTED.md`, `AGENTS.md`).
2. Writes `package.json`, `tsconfig.json`, and `.nutin-meta.json`.
3. Runs `git init`, when git is available. Nothing is committed: make the first commit yourself. `nutin-update` needs the project committed before it changes anything.
4. Installs the dependencies with the chosen package manager.

**Keep `.nutin-meta.json` in the repository**: `nutin-update` and `nutin-add` read it.

## Next steps

```bash
cd my-app
npm run serve   # build, then serve on http://localhost:9090
npm run dev     # the same, rebuilding and reloading on each change
```

An extension project has no dev server: build it with `npm run build`, then load it in the browser (see [How do I create a browser extension?](./HOWDOI_CREATE_A_BROWSER_EXTENSION.md)).

In a widget project, `dev` and `serve` show `src/index.html`, a demo host page with the widget's elements on it (see [How do I create a widget?](./HOWDOI_CREATE_A_WIDGET.md)).

The generated `GETTING_STARTED.md` walks through the project's structure, and `AGENTS.md` sums up the framework for coding agents (and for you).
