import { CONFIG_DEFAULTS, encapsulationValue } from './cli-options.js';
import type { ConfiguratorState } from './configurator-state.js';

type Value = boolean | string | string[];

// A JavaScript literal, as nutin.config.js writes it. Strings are already validated
// (language codes, identifiers, browser names), so they need no escaping.
function literal(value: Value): string {
  if (Array.isArray(value)) return `[${value.map(literal).join(', ')}]`;
  return typeof value === 'string' ? `'${value}'` : String(value);
}

function sameValue(a: Value, b: Value): boolean {
  return literal(a) === literal(b);
}

// [key, value] pairs that differ from the generated value, for the keys this type gets.
function changedKeyLines(pairs: [string, Value, Value | undefined][]): string[] {
  return pairs
    .filter(([, , generated]) => generated !== undefined)
    .filter(([, value, generated]) => !sameValue(value, generated as Value))
    .map(([key, value]) => `${key}: ${literal(value)},`);
}

// The nutin.config.js keys to change after creation, or null when every key keeps its generated value.
export function buildConfigSnippet(state: ConfiguratorState): string | null {
  const defaults = CONFIG_DEFAULTS[state.type];
  const top = changedKeyLines([
    ['tailwind', state.tailwind, defaults.tailwind],
    ['i18n', state.i18n, defaults.i18n],
    ['generateSEOFiles', state.generateSEOFiles, defaults.generateSEOFiles],
    ['trustedTypes', state.trustedTypes, defaults.trustedTypes],
  ]);
  const block = (name: string, lines: string[]) => (lines.length === 0 ? [] : [
    `${name}: {`,
    ...lines.map((line) => `  ${line}`),
    '},',
  ]);
  const widget = block('widget', changedKeyLines([
    ['globalName', state.globalName, defaults.widget?.globalName],
    ['encapsulation', encapsulationValue(state.encapsulation), defaults.widget && encapsulationValue(defaults.widget.encapsulation)],
  ]));
  const extension = block('extension', changedKeyLines([
    ['browsers', state.browsers, defaults.extension?.browsers],
  ]));
  const lines = [...top, ...widget, ...extension];
  if (lines.length === 0) return null;
  return [
    '// nutin.config.js: only the keys to change',
    'export default {',
    ...lines.map((line) => `  ${line}`),
    '  // …keep the other keys',
    '}',
  ].join('\n');
}
