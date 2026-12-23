import { FEATURE_INSTALLS, installCommand, NEXT_STEPS, OPT_IN_PACKAGES } from './cli-options.js';
import { activeFeatures, compatibleFeatures, hasProblems, problemsOf } from './configurator-state.js';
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
// `nutin add` refuses uncommitted changes: a fresh project's files are committed first, and each added
// feature before the next one (which also keeps each add's undo command working).
// Then one install, when an added feature listed packages in package.json (markdown, a11y).
function featureCommands(state: ConfiguratorState): string[] {
  const picked = activeFeatures(state);
  if (picked.length === 0) return [];
  const available = compatibleFeatures(state.type);
  const adds = picked.length === available.length && available.length > 1
    ? [`${CLI} add all`]
    : picked.flatMap((feature, index) => [
      ...(index > 0 ? [`git add -A && git commit -m "Add ${picked[index - 1]}"`] : []),
      `${CLI} add ${feature}`,
    ]);
  const install = picked.some((feature) => FEATURE_INSTALLS.includes(feature)) ? [installCommand(state.packageManager)] : [];
  return ['git add -A && git commit -m "Initial commit"', ...adds, ...install];
}

// "a", "a and b", "a, b and c".
function listOf(names: readonly string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

// npm passes a script its arguments only after `--`.
function argsSeparator(state: ConfiguratorState): string {
  return state.packageManager === 'npm' ? ' --' : '';
}

// Tailwind needs packages the project doesn't install at creation: the first build asks for them.
function installNote(state: ConfiguratorState): string[] {
  if (!state.tailwind) return [];
  return [`# The first build asks to install ${listOf(OPT_IN_PACKAGES.tailwind)}:\n# answer yes, or run "${state.packageManager} run build${argsSeparator(state)} -y".`];
}

// The type's next steps: commands as they are, explanations as shell comments.
function nextSteps(state: ConfiguratorState): string[] {
  return NEXT_STEPS[state.type](state.packageManager).map((step) => ('command' in step ? step.command : `# ${step.note}`));
}

// The commands in three steps, like the website's "First steps": create the project, add its features
// (from inside it, so the `cd` goes with them), then run it (the `cd` comes here when there's no feature
// to add). The nutin.config.js changes show between features and run.
export interface ProjectCommands {
  create: string[];
  // Empty when no feature is picked.
  features: string[];
  run: string[];
}

// The commands for a state without problems (see projectOutputOf()).
export function buildCommands(state: ConfiguratorState): ProjectCommands {
  const cd = `cd ${state.name}`;
  const adds = featureCommands(state);
  return {
    create: [createCommand(state)],
    features: adds.length > 0 ? [cd, ...adds] : [],
    run: [...(adds.length > 0 ? [] : [cd]), ...installNote(state), ...nextSteps(state)],
  };
}

export interface ProjectOutput {
  commands: ProjectCommands;
  // The nutin.config.js changes, or null when every key keeps its generated value.
  configSnippet: string | null;
}

// What the output shows, computed once per state. Null while a field has a problem: the name would go
// unchecked into shell lines, and the strings unescaped into the snippet's JavaScript.
export function projectOutputOf(state: ConfiguratorState): ProjectOutput | null {
  if (hasProblems(problemsOf(state))) return null;
  return { commands: buildCommands(state), configSnippet: buildConfigSnippet(state) };
}
