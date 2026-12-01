import path from 'path';
import * as fsExtra from 'fs-extra';
import { DEFAULT_TYPE, PROJECT_TYPES, projectTypeOf, isWidgetTag } from './project-types.mjs';

const fs = fsExtra.default;

// What a project is, read from its files: for a project without .nutin-meta.json (rebuilt by
// meta-bootstrap-prompt.mjs), and for what an older meta doesn't record (withWidgetTag()).

// `--js-only` apps have the type's entry file (src/app/main.js, a widget's widgets.js) and no .ts one.
export async function detectLang(projectPath, type) {
  const entry = path.join(projectPath, 'src', 'app', PROJECT_TYPES[type].appEntry);
  const hasJs = await fs.pathExists(`${entry}.js`);
  const hasTs = await fs.pathExists(`${entry}.ts`);
  return hasJs && !hasTs ? 'js' : 'ts';
}

// defineWidgets({ 'shop-cart': ... }) in src/app/widgets.(ts|js): its first tag (a quoted key, after
// any comments), the one the project was created with. null when there's none to read, or it isn't a
// widget tag (isWidgetTag()): it would go into generated code as it is.
const FIRST_WIDGET_TAG_RE = /defineWidgets\s*\(\s*\{\s*(?:(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)\s*)*(['"])([^'"\n]+)\1/;

export async function detectWidgetTag(projectPath) {
  for (const file of ['widgets.ts', 'widgets.js']) {
    const widgetsPath = path.join(projectPath, 'src', 'app', file);
    if (!(await fs.pathExists(widgetsPath))) continue;
    const match = FIRST_WIDGET_TAG_RE.exec(await fs.readFile(widgetsPath, 'utf-8'));
    if (match) return isWidgetTag(match[2]) ? match[2] : null;
  }
  return null;
}

// The meta, with a widget's tag (`widgetTag`) when it was written before nutin recorded it: read from
// src/app/widgets. Left out when it can't be read: the tag then comes from the package's name.
export async function withWidgetTag(projectPath, meta) {
  if (projectTypeOf(meta) !== 'widget' || meta.widgetTag) return meta;
  const widgetTag = await detectWidgetTag(projectPath);
  return widgetTag ? { ...meta, widgetTag } : meta;
}

// { type, extension, widgetTag? }: a browser extension project has src/extension/manifest.json (extension:
// its surface), a widget project the widget shell in src/core/widget/ (widgetTag: see detectWidgetTag()).
export async function detectType(projectPath) {
  if (await fs.pathExists(path.join(projectPath, 'src', 'core', 'widget'))) {
    const widgetTag = await detectWidgetTag(projectPath);
    return { type: 'widget', extension: false, ...(widgetTag ? { widgetTag } : {}) };
  }
  const manifestPath = path.join(projectPath, 'src', 'extension', 'manifest.json');
  if (await fs.pathExists(manifestPath)) {
    const manifest = await fs.readFile(manifestPath, 'utf-8');
    return { type: 'extension', extension: manifest.includes('default_popup') ? 'popup' : 'side-panel' };
  }
  return { type: DEFAULT_TYPE, extension: false };
}
