import path from 'path';
import * as fsExtra from 'fs-extra';
import inquirer from 'inquirer';
import { print } from '../utils/print.mjs';
import { FileGenerator } from '../common/file-generator.mjs';
import { FEATURES } from '../common/feature-registry.mjs';
import { PACKAGE_VERSION } from '../common/package-data.mjs';
import { readProjectMeta, updateProjectMeta, saveProjectMeta } from '../common/project-meta.mjs';
import { bootstrapProjectMeta } from '../common/meta-bootstrap-prompt.mjs';
import { FeatureContextBuilder } from './feature-context-builder.mjs';
import { updatePackageJson } from './package-json-updater.mjs';
import { updateNutinConfig } from './nutin-config-updater.mjs';
import { patchBaseTemplates } from './base-template-patcher.mjs';
import { typeName, incompatibilityOf } from '../common/project-types.mjs';
import { detectType, metaTypeOf } from '../common/project-detection.mjs';
import { runScriptCommand, getInstallCommand } from '../common/package-json-helper.mjs';
import { UserError, isDebug } from '../utils/errors.mjs';
import { getWorkingTreeStatus, printUndoHint, dirtyTreeError, noGitWarning } from '../common/git.mjs';
import { createProjectWriter } from '../common/project-writer.mjs';
import { compareVersions, assertValidVersion } from '../common/version-compare.mjs';

const fs = fsExtra.default;

// What to do once a feature is added, by feature: pm is the project's package manager.
const NEXT_STEPS = {
  docker: (pm) => [
    `Build the image with "${runScriptCommand(pm, 'docker:build')}", then start it with "${runScriptCommand(pm, 'docker:run')}".`,
    `"${runScriptCommand(pm, 'docker:run', '--help')}" lists their flags (detached run, tags...).`,
  ],
  markdown: (pm) => [
    'List your Markdown folders in nutin.config.js "markdownSources.sourceFolders": each one is served at /<folder name>. Start from the generated "markdown-content" folder.',
    `Run "${getInstallCommand(pm)}": marked and gray-matter are now in package.json's devDependencies.`,
    `"${runScriptCommand(pm, 'markdown:check')}" checks the Markdown folders without building.`,
  ],
  a11y: (pm) => [
    `Run "${getInstallCommand(pm)}": a11y-elements is now in package.json's dependencies.`,
    'Import its elements as usual: the build points them at this app\'s sanitizer (src/core/a11y-host.ts), and html`` / raw() work in notify(), h() and confirmDialog().',
    'nutin.config.js "a11y.trustLevel" sets how that markup is sanitized (\'normal\' by default).',
  ],
};

export class FeatureAdder {
  constructor() {
    this.fileGenerator = new FileGenerator();
    this.builder = new FeatureContextBuilder();
  }

  async addFeatureToProject(featureKey, options = {}) {
    // The command (index.mjs) validates what the user typed: an unknown key here is a bug in the caller.
    const feature = FEATURES.find((candidate) => candidate.key === featureKey);
    if (!feature) throw new Error(`Unknown feature: ${featureKey}`);

    const projectPath = process.cwd();
    await this.validateProject(projectPath);

    const meta = await readProjectMeta(projectPath);
    const type = await this.projectType(projectPath, meta);
    const reason = incompatibilityOf(type, feature.key);
    if (reason) {
      throw new UserError(`${feature.key} can't be added to a ${typeName(type)} project: ${reason}.`);
    }
    if (this.isAlreadyEnabled(meta, feature)) return;

    await this.addFeatures(projectPath, [feature], options);
  }

  // nutin-add all: every feature the project can have.
  async addAllFeatures(options = {}) {
    const projectPath = process.cwd();
    await this.validateProject(projectPath);

    const meta = await readProjectMeta(projectPath);
    const type = await this.projectType(projectPath, meta);
    const compatible = FEATURES.filter((feature) => !incompatibilityOf(type, feature.key));
    if (compatible.length === 0) {
      print.gray(`No feature can be added to a ${typeName(type)} project: there is nothing to do.`);
      return;
    }
    const features = compatible.filter((feature) => !this.isAlreadyEnabled(meta, feature));
    if (features.length === 0) return;

    await this.addFeatures(projectPath, features, options);
  }

  // Without .nutin-meta.json (rebuilt later, by checkedMeta()), from the project's files:
  // nothing is written before the git check. With one, its type, checked against the files (metaTypeOf()).
  async projectType(projectPath, meta) {
    return meta ? metaTypeOf(projectPath, meta) : (await detectType(projectPath)).type;
  }

  // A feature is added from this CLI's templates: its {{#if}} lines are patched into the project's
  // files, and its own files can import code those templates have. A project on another version
  // could take the patches and still not build, so the versions must match. `projectVersion` is
  // .nutin-meta.json's, or the one given when the file is rebuilt (see checkedMeta()).
  assertSameVersion(projectVersion, feature) {
    assertValidVersion(projectVersion);
    const comparison = compareVersions(projectVersion, PACKAGE_VERSION);
    if (comparison === 0) return;
    if (comparison < 0) {
      throw new UserError(
        `This project is on nutin v${projectVersion} and this CLI is v${PACKAGE_VERSION}: features are added from the CLI's version. ${feature.key} wasn't added.`,
        { hint: `Run nutin-update first, then add ${feature.key} again.` },
      );
    }
    throw new UserError(
      `This project is on nutin v${projectVersion}, newer than this CLI (v${PACKAGE_VERSION}). ${feature.key} wasn't added.`,
      { hint: `Install the latest nutin with "npm i -g @nutin/cli", then add ${feature.key} again.` },
    );
  }

  // .nutin-meta.json, its version checked first: a rebuilt one (no file yet) is only written once it
  // passes, so a refused add leaves nothing behind for nutin-update's clean-tree check to stop on.
  async checkedMeta(projectPath, feature, writer) {
    const recorded = await readProjectMeta(projectPath, writer);
    const meta = recorded ?? (await bootstrapProjectMeta(projectPath));
    this.assertSameVersion(meta.version, feature);
    if (!recorded) await saveProjectMeta(projectPath, meta, writer);
    return meta;
  }

  isAlreadyEnabled(meta, feature) {
    if (!meta?.features?.[feature.key]) return false;
    print.gray(`${feature.key} is already enabled in this project — skipping.`);
    return true;
  }

  // The git check runs once, before anything is written (checkedMeta() can write .nutin-meta.json).
  // One writer for every feature: with --dry-run, each one sees what the ones before it would write.
  async addFeatures(projectPath, features, options) {
    const writer = createProjectWriter({ dryRun: Boolean(options.dryRun) });
    const undoable = await this.checkUndoable(projectPath, features, options);
    if (undoable === null) return;

    for (const feature of features) {
      await this.addOne(projectPath, feature, writer);
    }

    if (writer.dryRun) writer.printPlan(projectPath);
    else if (undoable) printUndoHint('change');
  }

  // true: the project folder is committed, so the undo command reverts exactly what nutin-add writes.
  // false: go on, without the undo command (dirty tree with --allow-dirty, or no git and confirmed / --yes).
  // null: stop, nothing written. A dirty tree throws without --allow-dirty, as in nutin-update.
  // --dry-run never stops here: it says when a real run would, and never asks.
  async checkUndoable(projectPath, features, { yes = false, allowDirty = false, dryRun = false } = {}) {
    const status = await getWorkingTreeStatus(projectPath);
    const action = `adding ${features.map((feature) => feature.key).join(' and ')}`;
    if (status.repo) {
      if (status.changes.length === 0) return true;
      if (allowDirty) return false;
      const error = dirtyTreeError(action, status.changes);
      if (!dryRun) throw error;
      print.warn(`⚠️  A real run would stop here: ${error.message}`);
      return false;
    }

    print.warn(noGitWarning(status, action));
    if (yes || dryRun) return false;

    // inquirer can't prompt without a TTY: it throws on a closed stdin and waits forever on an open pipe.
    if (!process.stdin.isTTY) {
      print.warn('Non-interactive shell detected — skipping the confirmation prompt.');
      print.boldInfo('Re-run with --yes to add it anyway. No files were changed.');
      return null;
    }

    const { proceed } = await inquirer.prompt([
      { type: 'confirm', name: 'proceed', message: 'Continue anyway?', default: false },
    ]);
    if (!proceed) {
      print.boldError('Aborted — no files were changed.');
      return null;
    }
    return false;
  }

  async addOne(projectPath, feature, writer) {
    print.boldInfo(`\n${writer.dryRun ? 'Dry run: adding' : 'Adding'} ${feature.key} to ${projectPath}...`);

    await this.checkedMeta(projectPath, feature, writer);
    const context = await this.builder.buildContext(projectPath, feature, writer);

    await this.applyFeatureTemplate(projectPath, feature, context, writer);
    await this.runPostAddTasks(projectPath, feature, context, writer);

    if (writer.dryRun) {
      print.boldInfo(`${feature.key} would be added.`);
      return;
    }
    print.boldInfo(`${feature.key} added.`);
    this.printNextSteps(feature, context);
  }

  async validateProject(projectPath) {
    const packageJsonPath = path.join(projectPath, 'package.json');
    if (!(await fs.pathExists(packageJsonPath))) {
      throw new UserError(`No package.json found in ${projectPath}.`, { hint: 'Run this from the root folder of a nutin project.' });
    }
    if (!(await fs.pathExists(path.join(projectPath, 'nutin.config.js')))) {
      throw new UserError(`No nutin.config.js found in ${projectPath}: this isn't a nutin project.`, { hint: 'Run this from the root folder of a nutin project.' });
    }
  }

  async applyFeatureTemplate(projectPath, feature, context, writer) {
    const skipped = [];
    const layers = await this.fileGenerator.featureLayers(feature.key, context);
    await this.fileGenerator.processLayers(layers, projectPath, context, { skipExisting: true, skipped, writer });
    if (skipped.length > 0) {
      print.gray(`Kept ${skipped.length} file(s) that already exist${isDebug() ? '' : ' (--debug lists them)'}.`);
    }

    await updatePackageJson(projectPath, feature, writer);
    await updateNutinConfig(projectPath, feature, writer);
    await patchBaseTemplates(projectPath, feature, context, this.fileGenerator, writer);
  }

  async runPostAddTasks(projectPath, feature, context, writer) {
    // The version stays the project's: it equals the CLI's here (assertSameVersion), and only nutin-update changes it.
    await updateProjectMeta(projectPath, {
      packageManager: context.packageManager,
      features: { [feature.key]: true },
    }, writer);
    // Nothing is installed here: package-json-updater.mjs lists the feature's packages, and the next steps say to install.
  }

  printNextSteps(feature, context) {
    const steps = NEXT_STEPS[feature.key]?.(context.packageManager);
    if (!steps) return;
    print.info('\nNext steps:');
    steps.forEach((step, index) => print.gray(`  ${index + 1}. ${step}`));
  }
}

export const featureAdder = new FeatureAdder();

export async function addFeatureToProject(featureKey, options = {}) {
  return featureAdder.addFeatureToProject(featureKey, options);
}

export async function addAllFeatures(options = {}) {
  return featureAdder.addAllFeatures(options);
}
