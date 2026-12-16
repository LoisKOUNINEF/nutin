# How do I add a feature?

From the project's root:

```bash
nutin-add docker
nutin-add markdown
nutin-add a11y
nutin-add all       # every one the project type allows
```

| Feature | Adds | Docs |
|---|---|---|
| `docker` | A Dockerfile and nginx config, and the `docker:build`/`docker:run` scripts | [How do I use the Docker feature?](../OPTIONS_AND_FEATURES/HOWDOI_USE_DOCKER_FEATURE.md) |
| `markdown` | Markdown folders compiled into routed pages, and the `markdown:check` script | [How do I use the Markdown feature?](../OPTIONS_AND_FEATURES/HOWDOI_USE_MARKDOWN_FEATURE.md) |
| `a11y` | a11y-elements on the app's own sanitizer and Trusted Types policy: `html` templates work in its `notify()`, `h()`, ... | [How do I use the a11y feature?](../OPTIONS_AND_FEATURES/HOWDOI_USE_A11Y_FEATURE.md) |

A feature can only be removed by hand once it's added. See [What is the difference between options and features?](../OPTIONS_AND_FEATURES/WHATIS_THE_DIFFERENCE_BETWEEN_OPTIONS_AND_FEATURES.md)

## What it does

1. **Adds the feature's files.** A file that already exists at the same path is kept, and listed as skipped.
2. **Adds its scripts and packages to `package.json`.** A script you already have under the same name is kept, and so is a package you already list, in any section, at its version. When that version range allows versions older than the feature needs, it warns: change the range, then install.
3. **Adds its configuration to `nutin.config.js`**, under a `// Nutin features` comment: `dockerPorts` for docker, `markdownSources` for markdown, `a11y` for a11y. A key that's already there is kept.
4. **Updates the Nutin files that change with the feature** (e.g. `tools/builder/builder.js` gets the markdown build step). Your own edits to those files are kept. When a change can't be placed automatically, it's printed as a patch to apply by hand.
5. **Records the feature in `.nutin-meta.json`,** so `nutin-update` updates its files too. Adding a feature that's already there does nothing.

## Project version

A feature is added from your Nutin CLI's templates, so the project has to be on the same version: `nutin-add` compares the version in `.nutin-meta.json` (or the one you give when that file is missing, see below) with its own before adding anything.

- An older project: run [`nutin-update`](HOWDOI_UPDATE_A_NUTIN_PROJECT.md) first, then add the feature.
- A newer project: install the latest CLI first.

## Undoing a feature

Before writing anything, `nutin-add` checks that the project folder is committed: no changes and no untracked files. Otherwise it lists them and stops; commit or stash them first. So the changes are easy to review, and to undo. From the project folder:

```bash
git checkout -- . && git clean -fd
```

Only the project folder is checked, so a project inside a larger repository isn't blocked by changes elsewhere in it.

- Without [git](https://git-scm.com), or outside a git repository, `nutin-add` warns that the change can't be undone with git and asks to confirm.
- `-y`, `--yes`: add without asking. Required in a non-interactive shell (e.g. CI); without it, nothing is changed.
- `--allow-dirty`: add even when the project has uncommitted changes or untracked files. Without git, or outside a git repository, it still asks: pass `-y` too.

## Previewing a feature

```bash
nutin-add markdown --dry-run
```

It lists every file adding the feature would create or modify, without writing anything. A change to a Nutin file that can't be placed automatically is printed as a patch, as in a real run. With `nutin-add all --dry-run`, each feature is shown on top of the ones before it.

It doesn't ask for confirmation, and it runs even with uncommitted changes: it says when a real run would stop.

## Dependencies

`nutin-add` writes a feature's packages to `package.json`, but doesn't install them: run your package manager's install afterwards (it's in the next steps it prints).

- docker needs no npm package. It needs Docker, to build and run the image.
- markdown adds `marked` and `gray-matter` to `devDependencies`. If they aren't installed, the first dev build asks to install them; pass `-- -y` to install them without asking (`npm run build -- -y`), e.g. in CI. Production builds never install anything: they fail with the command to run.
- a11y adds `a11y-elements` to `dependencies`: a runtime package, shipped in your bundle wherever you import its elements. `nutin-add all` adds it too.

## Projects without `.nutin-meta.json`

Projects created before Nutin recorded it have no `.nutin-meta.json`. `nutin-add` then asks which Nutin version created the project and which features it has, and writes the file. That needs an interactive terminal.

## Browser extensions

`docker` and `markdown` can't be added to a project created with `--type extension`: an extension has no server, and Markdown pages need the router, which extension pages don't use.
