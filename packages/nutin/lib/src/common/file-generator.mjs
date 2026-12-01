import path from 'path';
import { fileURLToPath } from 'url';
import * as fsExtra from 'fs-extra';
import { TemplateCompiler } from './template-compiler.mjs';
import { print } from '../utils/print.mjs';
import { isDebug } from '../utils/errors.mjs';
import { FEATURES } from './feature-registry.mjs';
import { toJsOutput } from './transpile-ts.mjs';
import { NOT_IN_EXTENSIONS } from './extension.mjs';
import { PROJECT_TYPES } from './project-types.mjs';
import { realWriter } from './project-writer.mjs';

const fs = fsExtra.default;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.svg',
  '.ico', '.woff', '.woff2', '.ttf', '.otf', '.eot',
  '.mp4', '.webm', '.mp3', '.wav', '.ogg',
  '.pdf', '.zip', '.tar', '.gz'
]);

// Template-repo housekeeping, never generated; the folder itself is still created (ensureDir).
const IGNORED_TEMPLATE_FILES = new Set(['.DS_Store', '.gitkeep']);

// Templates that only make sense in a TypeScript project — not generated for JS-only ones.
const TS_ONLY_TEMPLATES = [
  path.join('tools', 'builder', 'core', 'app', 'compile-ts.js.hbs'),
  path.join('tools', 'builder', 'core', 'app', 'handler-refs.js.hbs'),
  path.join('tools', 'builder', 'core', 'app', 'handler-refs.test.js.hbs'),
  path.join('tools', 'builder', 'core', 'app', 'ts-errors.js.hbs'),
  path.join('tools', 'builder', 'core', 'app', 'ts-errors.test.js.hbs'),
];

// A layer's own folders, not part of the project tree (see templateLayers()). partials/: Handlebars
// partials for the templates (see partialsOf()).
const LAYER_FOLDERS = new Set(['branches', 'types', 'partials']);

/* DEPRECATED: Will be removed in the next major version. */
// Legacy layout (no templates/types/): base templates an extension project doesn't get. Folder entries end with '/'.
function isNotInExtensions(templatePath) {
  const posixPath = templatePath.split(path.sep).join('/');
  return NOT_IN_EXTENSIONS.some((entry) => (entry.endsWith('/')
    ? posixPath.includes(`/base/${entry}`)
    : posixPath.endsWith(`/base/${entry}`)
  ));
}

// A template folder's layers: the folder itself, its branches/ (files with per-type or per-feature
// branches), then the same for its types/<type>/. Each layer maps onto the project root.
async function expandLayer(dir, type) {
  if (!(await fs.pathExists(dir))) return [];
  const layers = [dir];
  if (await fs.pathExists(path.join(dir, 'branches'))) layers.push(path.join(dir, 'branches'));
  return [...layers, ...(await expandLayer(path.join(dir, 'types', type), type))];
}

// Whether a generated path (posix, folders ending with '/') is one of the type's excludes.
function isExcluded(relPath, excludes) {
  return excludes.some((entry) => (entry.endsWith('/') ? relPath.startsWith(entry) : relPath === entry));
}

export class FileGenerator {
  constructor() {
    this.compiler = new TemplateCompiler();
  }

  async generateProjectFromTemplates(projectPath, context, templatesRoot = this.getTemplatesRoot()) {
    print.section('📝 Processing templates...');
    if (context.type === 'extension') print.info('Adding the browser extension files...');
    for (const feature of FEATURES) {
      if (context[feature.key]) print.info(`Adding ${feature.key} feature...`);
    }
    await this.processLayers(await this.templateLayers(templatesRoot, context), projectPath, context);
  }

  // Every layer a project of this type, with these features, is generated from, in order:
  // base, base/branches, types/<type> (and its branches), then each feature's (and its types/<type>).
  async templateLayers(templatesRoot, context) {
    const layers = await this.projectLayers(templatesRoot, context);
    for (const feature of FEATURES) {
      if (context[feature.key]) layers.push(...(await this.featureLayers(feature.key, context, templatesRoot)));
    }
    return layers;
  }

  // The layers every project of this type gets, whatever its features: base and types/<type>.
  async projectLayers(templatesRoot, context) {
    return [
      ...(await expandLayer(path.join(templatesRoot, 'base'), context.type)),
      ...(await expandLayer(path.join(templatesRoot, 'types', context.type), context.type)),
    ];
  }

  async featureLayers(featureKey, context, templatesRoot = this.getTemplatesRoot()) {
    return expandLayer(path.join(templatesRoot, 'features', featureKey), context.type);
  }

  // The Handlebars partials of these layers: { name: source } from each layer's partials/<name>.<ext>.hbs
  // (e.g. types/widget/partials/agents-section.md.hbs is "agents-section"). A later layer's wins.
  async partialsOf(layers) {
    const partials = {};
    for (const layer of layers) {
      const dir = path.join(layer, 'partials');
      if (!(await fs.pathExists(dir))) continue;
      for (const name of (await fs.readdir(dir)).sort()) {
        if (!name.endsWith('.hbs')) continue;
        partials[name.replace(/\..*$/, '')] = await fs.readFile(path.join(dir, name), 'utf8');
      }
    }
    return partials;
  }

  // The folders and template files of these layers, minus the type's excludes:
  // [{ relPath (posix, from the project root), isDirectory } | { relPath, templatePath }], each folder before its contents.
  async listTemplates(layers, context) {
    const excludes = PROJECT_TYPES[context.type]?.excludes ?? [];
    const entries = [];

    const walk = async (dir, relDir, isLayerRoot) => {
      for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
        if (IGNORED_TEMPLATE_FILES.has(entry.name)) continue;
        if (isLayerRoot && entry.isDirectory() && LAYER_FOLDERS.has(entry.name)) continue;

        const relPath = relDir ? `${relDir}/${entry.name}` : entry.name;
        const templatePath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          // A skipped folder isn't created empty either.
          if (isExcluded(`${relPath}/`, excludes)) continue;
          entries.push({ relPath, isDirectory: true });
          await walk(templatePath, relPath, false);
        } else if (!isExcluded(relPath.replace(/\.hbs$/, ''), excludes)) {
          entries.push({ relPath, templatePath });
        }
      }
    };

    for (const layer of layers) await walk(layer, '', true);
    return entries;
  }

  // options.writer: see project-writer.mjs (nutin-add --dry-run records the writes instead).
  // options.skipExisting / options.skipped: keep files already on disk (nutin-add).
  async processLayers(layers, outputDir, context, options = {}) {
    const writer = options.writer ?? realWriter;
    const partials = await this.partialsOf(layers);
    for (const entry of await this.listTemplates(layers, context)) {
      if (entry.isDirectory) {
        await writer.ensureDir(path.join(outputDir, entry.relPath));
      } else {
        const relDir = path.dirname(entry.relPath);
        await this.processTemplateFile(entry.templatePath, path.join(outputDir, relDir), path.basename(entry.relPath), context, { ...options, partials });
      }
    }
  }

  getTemplatesRoot() {
    return path.join(__dirname, '..', '..', '..', 'templates');
  }

  // { content, outputFileName, isBinary }, or null for a template this context doesn't get.
  // options.legacyLayout / options.includeExtensionExclusions: see legacyCollectTemplateTree().
  // options.partials: partialsOf() the layers this template comes from.
  async renderTemplateFile(templatePath, fileName, context, options = {}) {
    const isJsOnly = context.lang === 'js';
    if (isJsOnly && TS_ONLY_TEMPLATES.some((template) => templatePath.endsWith(template))) {
      return null;
    }
    if (options.legacyLayout && context.extension && !options.includeExtensionExclusions && isNotInExtensions(templatePath)) {
      return null;
    }

    const fileExt = path.extname(fileName).toLowerCase();
    const outputFileName = fileName.replace(/\.hbs$/, '');
    const isBinary = BINARY_EXTENSIONS.has(fileExt);

    let content;
    if (isBinary) {
      content = await fs.readFile(templatePath);
    } else if (fileName.endsWith('.hbs')) {
      content = await this.compiler.compileFile(templatePath, context, options.partials);
    } else {
      content = await fs.readFile(templatePath, 'utf8');
    }

    if (isJsOnly && !isBinary) {
      const jsOutput = await toJsOutput(outputFileName, content);
      return jsOutput && { ...jsOutput, isBinary };
    }

    return { outputFileName, isBinary, content };
  }

  async processTemplateFile(templatePath, outputDir, fileName, context, options = {}) {
    let rendered;
    try {
      rendered = await this.renderTemplateFile(templatePath, fileName, context, { partials: options.partials });
    } catch (error) {
      print.boldError(`❌ Failed to process template: ${fileName}`);
      throw error;
    }

    if (!rendered) {
      return;
    }

    const outputPath = path.join(outputDir, rendered.outputFileName);
    const writer = options.writer ?? realWriter;

    if (options.skipExisting && await writer.pathExists(outputPath)) {
      // Collected for one summary line (options.skipped); listed one by one with --debug.
      options.skipped?.push(outputPath);
      if (isDebug()) print.gray(`Skipped (already exists): ${outputPath}`);
      return;
    }

    await writer.writeFile(outputPath, rendered.content);
  }

  // What nutin generates for this context: Map(relative output path → { content, isBinary }).
  // templatesRoot may be an older version's (nutin-update's baseline).
  // options.includeExtensionExclusions: see legacyCollectTemplateTree().
  async collectTemplateTree(templatesRoot, context, options = {}) {
    if (!(await fs.pathExists(path.join(templatesRoot, 'types')))) {
      return this.legacyCollectTemplateTree(templatesRoot, context, options);
    }

    const result = new Map();
    const layers = await this.templateLayers(templatesRoot, context);
    const partials = await this.partialsOf(layers);
    for (const entry of await this.listTemplates(layers, context)) {
      if (entry.isDirectory) continue;
      const rendered = await this.renderTemplateFile(entry.templatePath, path.basename(entry.relPath), context, { partials });
      if (!rendered) continue;
      const relativeOutputPath = path.join(path.dirname(entry.relPath), rendered.outputFileName);
      result.set(relativeOutputPath, { content: rendered.content, isBinary: rendered.isBinary });
    }
    return result;
  }

  /* DEPRECATED: Will be removed in the next major version. */
  // The legacy layout (before 3.2.0: base/, features/ and the extension/ overlay, no types/), for
  // nutin-update's baseline from an older version.
  // options.includeExtensionExclusions: render the templates NOT_IN_EXTENSIONS lists anyway:
  // nutin-update reports such files (when they're on disk) as no longer generated.
  async legacyCollectTemplateTree(templatesRoot, context, options = {}) {
    const result = new Map();
    const legacyOptions = { ...options, legacyLayout: true };

    const baseDir = path.join(templatesRoot, 'base');
    if (await fs.pathExists(baseDir)) {
      await this.collectTemplateDirectory(baseDir, baseDir, context, result, legacyOptions);
    }

    const featuresDir = path.join(templatesRoot, 'features');
    for (const feature of FEATURES) {
      if (!context[feature.key]) continue;

      const featureDir = path.join(featuresDir, feature.key);
      if (await fs.pathExists(featureDir)) {
        await this.collectTemplateDirectory(featureDir, featureDir, context, result, legacyOptions);
      }
    }

    // Older template versions have no extension overlay.
    const extensionDir = path.join(templatesRoot, 'extension');
    if (context.extension && await fs.pathExists(extensionDir)) {
      await this.collectTemplateDirectory(extensionDir, extensionDir, context, result, legacyOptions);
    }

    return result;
  }

  /* DEPRECATED: Will be removed in the next major version. */
  async collectTemplateDirectory(dir, baseDir, context, result, options = {}) {
    const entries = await fs.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      if (IGNORED_TEMPLATE_FILES.has(entry.name)) continue;

      const entryPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        await this.collectTemplateDirectory(entryPath, baseDir, context, result, options);
      } else {
        const rendered = await this.renderTemplateFile(entryPath, entry.name, context, options);
        if (!rendered) continue;

        const relativeDir = path.relative(baseDir, dir);
        const relativeOutputPath = path.join(relativeDir, rendered.outputFileName);
        result.set(relativeOutputPath, { content: rendered.content, isBinary: rendered.isBinary });
      }
    }
  }
}
