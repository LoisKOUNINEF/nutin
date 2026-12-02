import { NEXT_STEPS, OPT_IN_PACKAGES } from './cli-options.js';
import { compatibleFeatures, isCompatible } from './configurator-state.js';
import type { ConfiguratorState } from './configurator-state.js';
import { buildConfigSnippet } from './config-snippet.js';

const CLI = 'npx @nutin/cli';

// The creation command: every choice the CLI would otherwise prompt for is given (-p, --surface),
// so it never waits for an answer.
export function createCommand(state: ConfiguratorState): string {
  const flags = [`-p ${state.packageManager}`];
  if (state.lang === 'js') flags.push('--js-only');
  if (state.type !== 'webapp') flags.push(`--type ${state.type}`);
  if (state.type === 'extension') flags.push(`--surface ${state.surface}`);
  return `${CLI} ${state.name} ${flags.join(' ')}`;
}

// `nutin add` lines. One feature per call, or `all` when every feature the type takes is picked.
// A fresh project's files are uncommitted, which `nutin add` refuses: the commit comes first,
// and keeps its undo command working.
function featureCommands(state: ConfiguratorState): string[] {
  const picked = state.features.filter((feature) => isCompatible(state.type, feature));
  if (picked.length === 0) return [];
  const available = compatibleFeatures(state.type);
  const adds = picked.length === available.length && available.length > 1
    ? [`${CLI} add all`]
    : picked.map((feature) => `${CLI} add ${feature}`);
  return ['git add -A && git commit -m "Initial commit"', ...adds];
}

// "a and b", "a, b and c": the packages always come in pairs.
function listOf(names: readonly string[]): string {
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

// Markdown and Tailwind need packages the project doesn't install at creation: the first build asks for them.
function installNote(state: ConfiguratorState): string[] {
  const packages = [
    ...(state.features.includes('markdown') && isCompatible(state.type, 'markdown') ? OPT_IN_PACKAGES.markdown : []),
    ...(state.tailwind ? OPT_IN_PACKAGES.tailwind : []),
  ];
  if (packages.length === 0) return [];
  return [`# The first build asks to install ${listOf(packages)}: answer yes, or run "${state.packageManager} run build -- -y" to install them without asking.`];
}

// The type's next steps: commands as they are, explanations as shell comments.
function nextSteps(state: ConfiguratorState): string[] {
  return NEXT_STEPS[state.type](state.packageManager)
    .map((step) => (step.startsWith(`${state.packageManager} `) ? step : `# ${step}`));
}

// The whole sequence, one line each, for a state without problems (see problemsOf()).
export function buildCommands(state: ConfiguratorState): string[] {
  return [
    createCommand(state),
    `cd ${state.name}`,
    ...featureCommands(state),
    ...(buildConfigSnippet(state) ? ['# Then apply the nutin.config.js changes below.'] : []),
    ...installNote(state),
    ...nextSteps(state),
  ];
}
