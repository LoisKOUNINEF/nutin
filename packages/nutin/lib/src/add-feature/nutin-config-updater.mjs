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
  a11y: {
    key: 'a11y',
    lines:
      "  a11y: {                  // a11y-elements, on this app's own sanitizer and Trusted Types policy\n" +
      "    trustLevel: 'normal',  // how markup given to a11y-elements is sanitized: 'strict', 'normal' or 'trusted'\n" +
      '  },\n',
    added: 'Added "a11y" to nutin.config.js.',
    manual: 'add "a11y: { trustLevel: \'normal\' }" to it manually.',
    // Another change the feature makes to the file: `apply` returns the content, changed or not.
    edit: {
      apply: withoutA11yPolicy,
      done: 'Removed "a11y-elements" from nutin.config.js "trustedTypes": a11y-elements parses through this app\'s policy now. Update that line\'s comment if it mentions it.',
    },
  },
};

// With the a11y feature, a11y-elements parses through this app's policy: its own "a11y-elements" policy
// isn't created any more, and the CSP no longer needs to list it.
const A11Y_POLICY = /^(['"`])a11y-elements\1$/;
const TRUSTED_TYPES_ARRAY_RE = /^([ \t]*trustedTypes:[ \t]*)\[([^\]]*)\]/m;

// content without 'a11y-elements' in its "trustedTypes" array (true once nothing else is left),
// or content as it is when the array doesn't list it.
export function withoutA11yPolicy(content) {
  const match = TRUSTED_TYPES_ARRAY_RE.exec(content);
  if (!match) return content;
  const segments = match[2].split(',');
  const index = segments.findIndex((segment) => A11Y_POLICY.test(segment.trim()));
  if (index === -1) return content;

  const [removed] = segments.splice(index, 1);
  // The first name keeps the removed one's leading whitespace (a multi-line array's indentation).
  if (index === 0 && segments.length) segments[0] = removed.match(/^\s*/)[0] + segments[0].trimStart();
  const rest = segments.join(',');
  const value = rest.replace(/[\s,]/g, '') === '' ? 'true' : `[${rest}]`;
  return content.slice(0, match.index) + match[1] + value + content.slice(match.index + match[0].length);
}

export async function updateNutinConfig(projectPath, feature, writer = realWriter) {
  const featureConfig = FEATURE_CONFIGS[feature.key];
  if (!featureConfig) return;

  const configPath = path.join(projectPath, 'nutin.config.js');
  const content = await writer.readFile(configPath, 'utf-8');

  let updated = withFeatureLines(content, featureConfig);
  if (updated !== content) writer.info(featureConfig.added);

  if (featureConfig.edit) {
    const edited = featureConfig.edit.apply(updated);
    if (edited !== updated) {
      writer.info(featureConfig.edit.done);
      updated = edited;
    }
  }

  if (updated !== content) await writer.writeFile(configPath, updated);
}

// content with the feature's lines in the "// Nutin features" block, or as it is (with a message
// saying why) when its key is there already or no place for the block is found.
function withFeatureLines(content, featureConfig) {
  if (new RegExp(`\\b${featureConfig.key}\\s*:`).test(content)) {
    print.info(`Kept your existing "${featureConfig.key}" in nutin.config.js.`);
    return content;
  }

  // Features share one "// Nutin features" block, created by whichever feature is added first.
  const optionLine = OPTION_LINE_RES.find((re) => re.test(content));
  if (FEATURES_HEADER_RE.test(content)) {
    return content.replace(FEATURES_HEADER_RE, `$1${featureConfig.lines}`);
  }
  if (optionLine) {
    return content.replace(optionLine, `$1${FEATURES_HEADER}${featureConfig.lines}`);
  }
  print.warn(`Could not find the "Nutin options" lines (trustedTypes, generateSEOFiles or tailwind) in nutin.config.js — ${featureConfig.manual}`);
  return content;
}
