# Switching package manager

Switching package manager in an existing Nutin app requires adapting:

- **breaking**: `packageManager` in `.nutin-meta.json` (used by `nutin-update` and `nutin-add`)
- **breaking**: `tools/dev/dev-serve.js`
- **breaking**: `tools/dev/watcher.js`
- **breaking**: `tools/testin-nutin/watch-tests.js`
- **breaking** *(if Docker feature is already added)*: `tools/docker/Dockerfile.template`
- *cosmetic*: `tools/generator/generator.js`, `tools/builder/builder.js`, `tools/testin-nutin/runner.js`, `tools/utils/build-lock.js`, `nutin.config.js`, the `docker:*`, `validate:widget` and extension scripts, `README.md` and `AGENTS.md` (messages and comments)
