import { buildCommands, createCommand, projectOutputOf } from '#root/dist/src/app/model/build-commands.js';
import { defaultState, withType } from '#root/dist/src/app/model/configurator-state.js';
import { PACKAGE_MANAGERS } from '#root/dist/src/app/model/cli-options.js';

const COMMIT = 'git add -A && git commit -m "Initial commit"';
const state = (changes = {}) => ({ ...defaultState(), ...changes });

const SERVE = (packageManager = 'npm') => `${packageManager} run serve # http://localhost:9090`;

describe('build-commands', () => {
  it('the untouched state creates a TypeScript web app with npm, without any prompt, and no features block', () => {
    expect(buildCommands(defaultState())).toEqual({
      create: ['npx @nutin/cli my-nutin-app -p npm'],
      features: [],
      run: ['cd my-nutin-app', SERVE()],
    });
  });

  it('every package manager goes to -p and to the next steps', () => {
    for (const packageManager of PACKAGE_MANAGERS) {
      const { create, run } = buildCommands(state({ packageManager }));
      expect(create).toEqual([`npx @nutin/cli my-nutin-app -p ${packageManager}`]);
      expect(run[run.length - 1]).toBe(SERVE(packageManager));
    }
  });

  it('JavaScript adds --js-only', () => {
    expect(createCommand(state({ lang: 'js' }))).toBe('npx @nutin/cli my-nutin-app -p npm --js-only');
  });

  it('an extension always names its surface, and its explanation is a comment', () => {
    const { create, run } = buildCommands(withType(state({ surface: 'popup', packageManager: 'pnpm' }), 'extension'));
    expect(create).toEqual(['npx @nutin/cli my-nutin-app -p pnpm --type extension --surface popup']);
    expect(run[1]).toBe('pnpm run build');
    expect(run[2]).toContain('# Load dist/chrome unpacked');
    expect(createCommand(withType(state(), 'extension'))).toContain('--surface side-panel');
  });

  it('leaving the extension type drops --surface', () => {
    const extension = withType(state({ surface: 'popup' }), 'extension');
    expect(createCommand(withType(extension, 'widget'))).toBe('npx @nutin/cli my-nutin-app -p npm --type widget');
    expect(createCommand(withType(extension, 'webapp'))).toBe('npx @nutin/cli my-nutin-app -p npm');
  });

  it('a widget runs its demo page', () => {
    const { create, run } = buildCommands(withType(state({ lang: 'js', packageManager: 'bun' }), 'widget'));
    expect(create).toEqual(['npx @nutin/cli my-nutin-app -p bun --js-only --type widget']);
    expect(run).toEqual(['cd my-nutin-app', SERVE('bun')]);
  });

  it('features: cd, a commit, then one add each with a commit between, or `add all` when the type takes them all; run has no cd then', () => {
    expect(buildCommands(state({ features: ['docker'] }))).toEqual({
      create: ['npx @nutin/cli my-nutin-app -p npm'],
      features: ['cd my-nutin-app', COMMIT, 'npx @nutin/cli add docker'],
      run: [SERVE()],
    });
    expect(buildCommands(state({ features: ['docker', 'a11y'], packageManager: 'yarn' })).features.slice(1)).toEqual([
      COMMIT, 'npx @nutin/cli add docker', 'git add -A && git commit -m "Add docker"', 'npx @nutin/cli add a11y', 'yarn install',
    ]);
    expect(buildCommands(state({ features: ['docker', 'markdown', 'a11y'] })).features.slice(1)).toEqual([COMMIT, 'npx @nutin/cli add all', 'npm install']);
  });

  it('markdown and a11y: one install after the adds; docker alone installs nothing', () => {
    expect(buildCommands(state({ features: ['markdown'], packageManager: 'bun' })).features.slice(1)).toEqual([COMMIT, 'npx @nutin/cli add markdown', 'bun install']);
    expect(buildCommands(state({ features: ['markdown', 'a11y'] })).features.slice(1)).toEqual([
      COMMIT, 'npx @nutin/cli add markdown', 'git add -A && git commit -m "Add markdown"', 'npx @nutin/cli add a11y', 'npm install',
    ]);
    expect(buildCommands(state({ features: ['docker'] })).features.some((line) => line.endsWith(' install'))).toBe(false);
  });

  it('a widget takes docker and a11y: `all` when both are picked', () => {
    const widget = withType(state({ features: ['docker', 'markdown'] }), 'widget');
    expect(buildCommands(widget).features.slice(1)).toEqual([COMMIT, 'npx @nutin/cli add docker']);
    const both = withType(state({ features: ['docker', 'markdown', 'a11y'] }), 'widget');
    expect(buildCommands(both).features.slice(1)).toEqual([COMMIT, 'npx @nutin/cli add all', 'npm install']);
  });

  it('an extension takes a11y alone, never `all`', () => {
    const extension = withType(state({ features: ['docker', 'markdown', 'a11y'] }), 'extension');
    expect(buildCommands(extension).features.slice(1)).toEqual([COMMIT, 'npx @nutin/cli add a11y', 'npm install']);
  });

  it('features a type refuses are never added, even if left in the state', () => {
    const { features, run } = buildCommands({ ...state({ features: ['docker', 'markdown'] }), type: 'extension' });
    expect(features).toEqual([]);
    expect(run[0]).toBe('cd my-nutin-app');
  });

  it('config changes are not announced in the commands: their block shows between features and run', () => {
    const { create, features, run } = buildCommands(state({ trustedTypes: true, features: ['docker'] }));
    expect([...create, ...features, ...run].some((line) => line.includes('nutin.config.js'))).toBe(false);
  });

  it('the project name goes to the command and to cd', () => {
    const { create, run } = buildCommands(defaultState('shop_2'));
    expect(create).toEqual(['npx @nutin/cli shop_2 -p npm']);
    expect(run[0]).toBe('cd shop_2');
    expect(buildCommands({ ...defaultState('shop_2'), features: ['docker'] }).features[0]).toBe('cd shop_2');
  });

  it('Tailwind: a comment in run says the first build asks to install its packages, and how to skip asking', () => {
    expect(buildCommands(state({ tailwind: true })).run).toEqual([
      'cd my-nutin-app',
      '# The first build asks to install tailwindcss and @tailwindcss/cli:\n# answer yes, or run "npm run build -- -y".',
      SERVE(),
    ]);
    const pnpm = buildCommands(state({ features: ['markdown'], tailwind: true, packageManager: 'pnpm' })).run;
    expect(pnpm[0]).toBe('# The first build asks to install tailwindcss and @tailwindcss/cli:\n# answer yes, or run "pnpm run build -y".');
    const widget = buildCommands(withType(state({ tailwind: true }), 'widget')).run;
    expect(widget.some((line) => line.includes('tailwindcss and @tailwindcss/cli'))).toBe(true);
    expect(buildCommands(state({ features: ['markdown'] })).run.some((line) => line.includes('asks to install'))).toBe(false);
  });

  it('a markdown left in the state of a type that refuses it installs nothing', () => {
    const { features } = buildCommands({ ...state({ features: ['docker', 'markdown'] }), type: 'widget' });
    expect(features.some((line) => line.endsWith(' install'))).toBe(false);
  });

  it('projectOutputOf: the commands and the snippet once, nothing while a field has a problem', () => {
    expect(projectOutputOf(defaultState())).toEqual({ commands: buildCommands(defaultState()), configSnippet: null });
    const output = projectOutputOf(state({ tailwind: true }));
    expect(output.configSnippet).toContain('tailwind: true,');
    expect(output.commands).toEqual(buildCommands(state({ tailwind: true })));
    expect(projectOutputOf(state({ name: 'Bad Name' }))).toBe(null);
    expect(projectOutputOf(state({ i18n: ["fr'"] }))).toBe(null);
  });
});
