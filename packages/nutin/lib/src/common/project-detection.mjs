import path from 'path';
import * as fsExtra from 'fs-extra';
import { DEFAULT_TYPE, PROJECT_TYPES, projectTypeOf, isWidgetTag, isProjectType, typeName } from './project-types.mjs';
import { META_FILE_NAME } from './package-data.mjs';
import { EXTENSION_SURFACES } from './extension.mjs';
import { UserError } from '../utils/errors.mjs';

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

// The type a project's meta records, checked against its files (detectType()), and an extension's
// surface against its manifest (checkSurface()): nutin-update and nutin-add render templates and pick
// features by them, so a hand-edited value that isn't valid, or isn't this project's, is refused
// rather than used or replaced.
export async function metaTypeOf(projectPath, meta) {
  const valid = Object.keys(PROJECT_TYPES).join(', ');
  if (meta.type !== undefined && !isProjectType(meta.type)) {
    throw new UserError(`"type" in ${META_FILE_NAME} isn't a project type (got ${JSON.stringify(meta.type)}).`, {
      hint: `Set it to one of: ${valid}.`,
    });
  }
  const type = projectTypeOf(meta);
  const detected = (await detectType(projectPath)).type;
  if (type !== detected) {
    throw new UserError(`${META_FILE_NAME} records a ${typeName(type)} project ("type": "${type}"), but this is a ${typeName(detected)} project.`, {
      hint: `Set "type" to "${detected}" in ${META_FILE_NAME}.`,
    });
  }
  if (type === 'extension') await checkSurface(projectPath, meta.extension);
  return type;
}

// The surfaces src/extension/manifest.json declares: side-panel (`side_panel`), popup (`action.default_popup`).
// [] when it can't be read: nothing to check against.
async function manifestSurfaces(projectPath) {
  try {
    const manifest = await fs.readJSON(path.join(projectPath, 'src', 'extension', 'manifest.json'));
    return [manifest?.side_panel && 'side-panel', manifest?.action?.default_popup && 'popup'].filter(Boolean);
  } catch {
    return [];
  }
}

// An extension meta's `extension`: its surface, the default one when it's unset (as buildTypeContext()
// reads it). Refused when it isn't a surface, or the manifest declares only the other one: a manifest that
// declares both (a side panel with an action popup), or neither, can't tell.
async function checkSurface(projectPath, surface) {
  if (surface && !EXTENSION_SURFACES.includes(surface)) {
    throw new UserError(`"extension" in ${META_FILE_NAME} isn't an extension surface (got ${JSON.stringify(surface)}).`, {
      hint: `Set it to one of: ${EXTENSION_SURFACES.join(', ')}.`,
    });
  }
  const recorded = surface || EXTENSION_SURFACES[0];
  const declared = await manifestSurfaces(projectPath);
  if (declared.length === 1 && declared[0] !== recorded) {
    throw new UserError(
      `${META_FILE_NAME} records a ${recorded} extension (${surface ? `"extension": "${surface}"` : 'no "extension": the default'}), ` +
      `but src/extension/manifest.json declares a ${declared[0]}.`,
      { hint: `Set "extension" to "${declared[0]}" in ${META_FILE_NAME}.` },
    );
  }
}
