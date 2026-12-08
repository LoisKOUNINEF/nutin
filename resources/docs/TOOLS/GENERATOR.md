# Generator

## Usage 

```bash
<pm> run generate TYPE PATH/TO/NAME
<pm> run generate TYPE PATH/TO/NAME --dry-run
```

- `type` is a string (`component` || `view` || `service`).
- `path` is a target path (relative to `src/app/`) where files will be created; the script normalizes / extracts the last word to derive the `name`. 
- You choose the structure — new projects suggest `components/`, `views/` and `services/`, but any layout works.
- `--dry-run` lists the files it would create, without writing anything. It runs the same checks as a real run, so it stops in the same cases. With npm, it works with or without `--`.

## Files generated

**Target directory:** `src/app/<path>/<to>/<name>/` or `src/app/<name>/` if only `name` was provided.

The generator stops without writing anything if the target directory already exists and isn't empty (folder names carry no type suffix, so a view and a component generated at the same path would otherwise share a folder). 

Generated elements are not re-exported from any barrel file: import them by their file path.

- Component class: `<name>.<type>.ts`

Generator-produced components and views intentionally include the `__TEMPLATE_PLACEHOLDER__` token. This is by design: this token is used on build to inject HTML templates into those files.

- HTML template: `<name>.<type>.html`

A template can also be written directly inline (remove the `.html` file and the `__TEMPLATE_PLACEHOLDER__` token). Defining both an inline template and an external `.html` file, or neither, fails the build.

In TypeScript projects, templates are type-checked either way: the build merges `.html` templates before running `tsc`, and reports an error in one at its `.html` file and line (e.g. `src/app/components/task/task.component.html(3,13): error TS2339: Property 'nmae' does not exist on type 'ITask'.`). Editors don't see the markup in the `.ts` file, so these errors only show up in the build.

- *unless `tailwind` is on*: Stylesheet: `<name>.<type>.scss` (with Tailwind, styles are utilities in the template)
- *when `i18n` is on*: Locale files: `locales/*.json` - one per language listed in `nutin.config.js`'s `i18n`. For a view, each file is seeded with a top-level `title` key (used as a `document.title` fallback — see [How do I create a view?](../API/VIEWS_AND_ROUTING/HOWDOI_CREATE_A_VIEW.md)); component locale files don't get one.
- *when `testinNutin.includeApp` is on*: Test files: `<name>.<type>.test.js`

## Widget projects

In a widget project (`--type widget`), a component's template gets a root class under the widget's prefix, with a matching empty rule in its stylesheet (no stylesheet with `tailwind: true`), so the host page's own classes (`.box`, `.button`) never match it:

```html
<div class="my-widget__cart">Cart works !</div>
```

The prefix is the starter element's tag (`my-widget`, written into the generator when the project was created). `--class-prefix <name>` picks another one for a single run, e.g. the tag of the element the component belongs to:

```bash
<pm> run generate component cart --class-prefix shop-badge
npm run generate -- component cart --class-prefix shop-badge
```

With npm, put `--` before the arguments: npm refuses flags it doesn't know.
