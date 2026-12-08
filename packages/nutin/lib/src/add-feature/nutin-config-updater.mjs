import path from 'path';
import { print } from '../utils/print.mjs';

import { realWriter } from '../common/project-writer.mjs';

// The block goes after the last "Nutin options" line: trustedTypes (every type, since 3.2.0), else
// generateSEOFiles (web apps from before it), else tailwind. An array value (trustedTypes' policy
// names) may span lines: the block goes after its closing bracket's line.
const OPTION_LINE_RES = ['trustedTypes', 'generateSEOFiles', 'tailwind'].map((key) => new RegExp(`^([ \\t]*${key}:(?:[ \\t]*\\[[^\\]]*\\])?[^\\n]*\\n)`, 'm'));
const FEATURES_HEADER_RE = /^([ \t]*\/\/ Nutin features[^\n]*\n)/m;
const FEATURES_HEADER = '\n  // Nutin features\n';

const FEATURE_CONFIGS = {
  docker: {
    key: 'dockerPorts',
    lines: '  dockerPorts: [9090],     // Ports the Docker container exposes/listens on — edit as needed\n',
    added: 'Added "dockerPorts" to nutin.config.js: edit it if you need other ports.',
    manual: 'add "dockerPorts: [9090]" to it manually before building.',
  },
  markdown: {
    key: 'markdownSources',
    lines:
      '  markdownSources: {       // Markdown folders compiled to /generated/<name>.json at build time\n' +
      "    sourceFolders: ['markdown-content'], // folder paths, or { folder, hubFiles, routePrefix, sectionInPath, prefixReplacements, seo, sidebars }\n" +
      '  },\n',
    added: 'Added "markdownSources" to nutin.config.js.',
    manual: 'add "markdownSources: { sourceFolders: [\'markdown-content\'] }" to it manually.',
  },
};

export async function updateNutinConfig(projectPath, feature, writer = realWriter) {
  const featureConfig = FEATURE_CONFIGS[feature.key];
  if (!featureConfig) return;

  const configPath = path.join(projectPath, 'nutin.config.js');
  const content = await writer.readFile(configPath, 'utf-8');

  if (new RegExp(`${featureConfig.key}\\s*:`).test(content)) {
    print.info(`Kept your existing "${featureConfig.key}" in nutin.config.js.`);
    return;
  }

  // Features share one "// Nutin features" block, created by whichever feature is added first.
  let updated;
  const optionLine = OPTION_LINE_RES.find((re) => re.test(content));
  if (FEATURES_HEADER_RE.test(content)) {
    updated = content.replace(FEATURES_HEADER_RE, `$1${featureConfig.lines}`);
  } else if (optionLine) {
    updated = content.replace(optionLine, `$1${FEATURES_HEADER}${featureConfig.lines}`);
  } else {
    print.warn(`Could not find the "Nutin options" lines (trustedTypes, generateSEOFiles or tailwind) in nutin.config.js — ${featureConfig.manual}`);
    return;
  }

  await writer.writeFile(configPath, updated);
  writer.info(featureConfig.added);
}
