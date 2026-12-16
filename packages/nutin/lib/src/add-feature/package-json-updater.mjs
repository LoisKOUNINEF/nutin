import path from 'path';
import { print } from '../utils/print.mjs';
import { getDockerScripts, getMarkdownScripts, FEATURE_DEPENDENCIES } from '../common/package-json-helper.mjs';

import { realWriter } from '../common/project-writer.mjs';
import { compareVersions, lowestAllowed } from '../common/version-compare.mjs';

// The package.json sections a package can already be listed in: a feature's package is never added
// to a second one (a11y-elements kept in devDependencies stays there).
const PACKAGE_SECTIONS = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];

// listed: keys already taken elsewhere, skipped like the target's own.
function mergeAdditive(target, additions, listed = []) {
  const merged = { ...target };
  const added = [];
  const skipped = [];

  for (const [key, value] of Object.entries(additions)) {
    if (Object.prototype.hasOwnProperty.call(merged, key) || listed.includes(key)) {
      skipped.push(key);
    } else {
      merged[key] = value;
      added.push(key);
    }
  }

  return { merged, added, skipped };
}

// packageJson with `section` set. A new "dependencies" goes right before "devDependencies", where npm puts it.
function withSection(packageJson, section, value) {
  if (section in packageJson || section !== 'dependencies' || !('devDependencies' in packageJson)) {
    return { ...packageJson, [section]: value };
  }
  return Object.fromEntries(Object.entries(packageJson).flatMap(([key, existing]) => (
    key === 'devDependencies' ? [[section, value], [key, existing]] : [[key, existing]]
  )));
}

// A kept range that allows versions older than the feature's: a fresh install could pick one.
function warnOldRanges(result, entries) {
  for (const [name, wanted] of Object.entries(entries)) {
    const section = PACKAGE_SECTIONS.find((candidate) => result[candidate]?.[name] !== undefined);
    if (!section) continue;
    const kept = result[section][name];
    const keptLowest = lowestAllowed(kept);
    const wantedLowest = lowestAllowed(wanted);
    if (!keptLowest || !wantedLowest || compareVersions(keptLowest, wantedLowest) >= 0) continue;
    print.warn(`⚠️  package.json ${section} "${name}": "${kept}" allows versions older than this feature needs (${wanted}). Change it to "${wanted}", then install.`);
  }
}

const FEATURE_SCRIPTS = {
  docker: getDockerScripts,
  markdown: getMarkdownScripts,
};

// The feature's scripts and packages (FEATURE_DEPENDENCIES), added to package.json without replacing
// an entry the project already has. Nothing is installed here: the next steps say to.
export async function updatePackageJson(projectPath, feature, writer = realWriter) {
  const additions = {
    scripts: FEATURE_SCRIPTS[feature.key]?.() ?? {},
    ...(FEATURE_DEPENDENCIES[feature.key] ?? {}),
  };
  const sections = Object.entries(additions).filter(([, entries]) => Object.keys(entries).length > 0);
  if (!sections.length) return;

  const packageJsonPath = path.join(projectPath, 'package.json');
  const packageJson = await writer.readJSON(packageJsonPath);

  let changed = false;
  let result = packageJson;
  for (const [section, entries] of sections) {
    const listed = PACKAGE_SECTIONS.includes(section)
      ? PACKAGE_SECTIONS.flatMap((other) => Object.keys(result[other] ?? {}))
      : [];
    const { merged, added, skipped } = mergeAdditive(result[section] ?? {}, entries, listed);
    if (skipped.length > 0) {
      print.info(`Kept your existing package.json ${section === 'scripts' ? 'scripts' : 'entries'}: ${skipped.join(', ')}.`);
    }
    if (PACKAGE_SECTIONS.includes(section)) warnOldRanges(result, Object.fromEntries(skipped.map((name) => [name, entries[name]])));
    if (added.length > 0) {
      result = withSection(result, section, merged);
      changed = true;
    }
  }
  if (!changed) return;

  await writer.writeJSON(packageJsonPath, result);
  writer.info('Updated package.json.');
}
