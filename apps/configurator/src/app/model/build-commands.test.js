import { buildCommands, createCommand, projectOutputOf } from '#root/dist/src/app/model/build-commands.js';
import { defaultState, withType } from '#root/dist/src/app/model/configurator-state.js';
import { PACKAGE_MANAGERS } from '#root/dist/src/app/model/cli-options.js';

const COMMIT = 'git add -A && git commit -m "Initial commit"';
const state = (changes = {}) => ({ ...defaultState(), ...changes });

describe('build-commands', () => {
  it('the untouched state creates a TypeScript web app with npm, without any prompt', () => {
    expect(buildCommands(defaultState())).toEqual([
      'npx @nutin/cli my-nutin-app -p npm',
      'cd my-nutin-app',
      'npm run serve',
    ]);
  });

  it('every package manager goes to -p and to the next steps', () => {
    for (const packageManager of PACKAGE_MANAGERS) {
      const lines = buildCommands(state({ packageManager }));
      expect(lines[0]).toBe(`npx @nutin/cli my-nutin-app -p ${packageManager}`);
      expect(lines[lines.length - 1]).toBe(`${packageManager} run serve`);
    }
  });

  it('JavaScript adds --js-only', () => {
    expect(createCommand(state({ lang: 'js' }))).toBe('npx @nutin/cli my-nutin-app -p npm --js-only');
  });

  it('an extension always names its surface, and its explanation is a comment', () => {
    const lines = buildCommands(withType(state({ surface: 'popup', packageManager: 'pnpm' }), 'extension'));
    expect(lines[0]).toBe('npx @nutin/cli my-nutin-app -p pnpm --type extension --surface popup');
    expect(lines[2]).toBe('pnpm run build');
    expect(lines[3]).toContain('# Then load dist/chrome unpacked');
    expect(createCommand(withType(state(), 'extension'))).toContain('--surface side-panel');
  });

  it('leaving the extension type drops --surface', () => {
    const extension = withType(state({ surface: 'popup' }), 'extension');
    expect(createCommand(withType(extension, 'widget'))).toBe('npx @nutin/cli my-nutin-app -p npm --type widget');
    expect(createCommand(withType(extension, 'webapp'))).toBe('npx @nutin/cli my-nutin-app -p npm');
  });

  it('a widget runs its demo page', () => {
    const lines = buildCommands(withType(state({ lang: 'js', packageManager: 'bun' }), 'widget'));
    expect(lines[0]).toBe('npx @nutin/cli my-nutin-app -p bun --js-only --type widget');
    expect(lines[2]).toBe('bun run dev');
    expect(lines[3]).toContain('# The demo page (src/index.html)');
  });

  it('features come after a commit, one add each, or `add all` when the type takes them all', () => {
    expect(buildCommands(state({ features: ['docker'] }))).toEqual([
      'npx @nutin/cli my-nutin-app -p npm', 'cd my-nutin-app', COMMIT, 'npx @nutin/cli add docker', 'npm run serve',
    ]);
    expect(buildCommands(state({ features: ['markdown'] })).slice(2, 4)).toEqual([COMMIT, 'npx @nutin/cli add markdown']);
    expect(buildCommands(state({ features: ['docker', 'markdown'] })).slice(2, 4)).toEqual([COMMIT, 'npx @nutin/cli add all']);
  });

  it('a widget takes docker alone, never `all`', () => {
    const widget = withType(state({ features: ['docker', 'markdown'] }), 'widget');
    expect(buildCommands(widget).slice(2, 4)).toEqual([COMMIT, 'npx @nutin/cli add docker']);
  });

  it('features a type refuses are never added, even if left in the state', () => {
    const lines = buildCommands({ ...state({ features: ['docker', 'markdown'] }), type: 'extension' });
    expect(lines.includes(COMMIT)).toBe(false);
    expect(lines.some((line) => line.includes(' add '))).toBe(false);
  });

  it('config changes are announced before the next steps', () => {
    const lines = buildCommands(state({ trustedTypes: true }));
    expect(lines[lines.length - 2]).toBe('# Then apply the nutin.config.js changes below.');
    expect(buildCommands(defaultState()).some((line) => line.includes('nutin.config.js'))).toBe(false);
  });

  it('the project name goes to the command and to cd', () => {
    const lines = buildCommands(defaultState('shop_2'));
    expect(lines[0]).toBe('npx @nutin/cli shop_2 -p npm');
    expect(lines[1]).toBe('cd shop_2');
  });

  it('markdown and Tailwind: a comment says the first build asks to install their packages, and how to skip asking', () => {
    const markdown = buildCommands(state({ features: ['markdown'] }));
    expect(markdown[markdown.length - 2]).toBe('# The first build asks to install marked and gray-matter: answer yes, or run "npm run build -- -y" to install them without asking.');
    const both = buildCommands(state({ features: ['markdown'], tailwind: true, packageManager: 'pnpm' }));
    expect(both[both.length - 2]).toBe('# The first build asks to install marked, gray-matter, tailwindcss and @tailwindcss/cli: answer yes, or run "pnpm run build -- -y" to install them without asking.');
    const widget = buildCommands(withType(state({ tailwind: true }), 'widget'));
    expect(widget.some((line) => line.includes('tailwindcss and @tailwindcss/cli'))).toBe(true);
    expect(buildCommands(state({ features: ['docker'] })).some((line) => line.includes('asks to install'))).toBe(false);
  });

  it('a markdown left in the state of a type that refuses it asks for no packages', () => {
    const lines = buildCommands({ ...state({ features: ['markdown'] }), type: 'widget' });
    expect(lines.some((line) => line.includes('asks to install'))).toBe(false);
  });

  it('projectOutputOf: the commands and the snippet once, nothing while a field has a problem', () => {
    expect(projectOutputOf(defaultState())).toEqual({ commands: buildCommands(defaultState()), configSnippet: null });
    const output = projectOutputOf(state({ tailwind: true }));
    expect(output.configSnippet).toContain('tailwind: true,');
    expect(output.commands).toContain('# Then apply the nutin.config.js changes below.');
    expect(projectOutputOf(state({ name: 'Bad Name' }))).toBe(null);
    expect(projectOutputOf(state({ i18n: ["fr'"] }))).toBe(null);
  });
});
