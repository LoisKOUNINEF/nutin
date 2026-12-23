# [Nutin](https://www.nutin.dev)

`Framework structure. Vanilla freedom.`

Nutin provides the structure and tooling you'd expect from a framework, while keeping the underlying web platform visible and giving you code ownership.

## Install

Requires Node.js 24 or later.

```bash
# install package globally
npm install -g @nutin/cli
```

## New App

```bash
# create a new app
nutin-new # or create-nutin-app

# without global installation
npx @nutin/cli

# options
nutin-new my-app -p pnpm   # package manager (npm, yarn, pnpm or bun), asked otherwise
nutin-new my-app --js-only # plain JavaScript project (TypeScript is the default)
nutin-new my-app --type extension # Chrome and Firefox extension (--surface side-panel|popup, asked otherwise)
nutin-new my-app --type widget    # custom elements other sites embed with one script
```

## Add Feature

```bash
nutin-add <feature>
```

- `docker` (Dockerfile, nginx config, `docker:build`/`docker:run` scripts)
- `markdown` (Markdown folders compiled into routed pages).
- `a11y` ([`a11y-elements`](https://www.npmjs.com/package/a11y-elements) package integration).
- `all` adds all available features at once.
- `markdown` cannot be used in a widget project (`--type widget`). Neither `markdown` nor `docker` can be used in a browser extension project (`--type extension`)
- Your project must be committed first (`--allow-dirty` to skip), so a feature can be undone. Outside git it asks for confirmation (`-y` to skip the prompt).
- `--dry-run` lists the files it would create or modify, without writing anything.

## Update Nutin

```bash
# update to latest version while preserving your changes
nutin-update
nutin-update --dry-run # show what would change, and which files would get conflict markers, without writing anything
```

- Your project must be committed first (`--allow-dirty` to skip), so an update can always be undone.
- Files you edited are merged three-way with `git merge-file`.
- Overlapping edits get conflict markers: the project won't build, and `nutin-update` won't run again, until they're resolved.
- `NUTIN-UPDATE-REPORT.md` lists merged and conflicting files.

## Documentation

- [Documentation](https://www.nutin.dev/docs)

## Support

If you enjoy using Nutin, consider supporting its development via [Ko-fi](https://ko-fi.com/loiskouninef)
