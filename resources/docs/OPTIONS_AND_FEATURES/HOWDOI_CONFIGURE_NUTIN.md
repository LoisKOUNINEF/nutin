# How do I configure Nutin?

## Central configuration file

**`nutin.config.js`** - See inline comments in the actual file for details

- `i18n` — supported languages, default first (`['en', 'fr']`); `[]` means disabled. *See [How do I use i18n](HOWDOI_USE_I18N.md)*
- `tailwind`, `generateSEOFiles` — top-level option toggles.
- `trustedTypes` — parse HTML through a Trusted Types policy named `nutin` (`false` by default). An array of the page's other policy names turns it on too, and adds them to the Docker CSP. *See [Trusted Types](../API/COMPONENTS/HOWDOI_CONTROL_HTML_SANITIZATION.md#trusted-types)*
- `widget.{globalName, reset, encapsulation, budget}` — *widget projects*: a global for mounting from script. *See [How do I create a widget?](../CLI/HOWDOI_CREATE_A_WIDGET.md#mounting-from-script)*
- `builder.{sass.paths, esbuild}` — build pipeline behavior.
- `testinNutin.{includeFramework, includeTools, includeApp, coverage, jsdomOptions}` — built-in testing toolkit.
- `dockerPorts`, `markdownSources` - Nutin features configuration (*only when related feature is present*). See [How do I use the Docker feature?](HOWDOI_USE_DOCKER_FEATURE.md) and [How do I use the Markdown feature?](HOWDOI_USE_MARKDOWN_FEATURE.md). `nutin-add` adds them to a single `// Nutin features` block.

The tooling-only keys (`builder`, `testinNutin`, `dockerPorts`, `markdownSources`, `trustedTypes`, and `widget` in a widget project) aren't shipped in the browser bundle.

## Specialized configuration files

- `config/seo.json`: Configure route paths to generate SEO files. *See [How do I use SEO files generation](HOWDOI_USE_SEO_FILE_GENERATION.md)*
