import {
  activeFeatures, buildOptionsOf, defaultState, isSectionDefault, parseLanguages, problemsOf, resetSection, sameState, withType,
} from '#root/dist/src/app/model/configurator-state.js';
import { widgetTagOf } from '#root/dist/src/app/model/widget-tag.js';

const state = (changes = {}) => ({ ...defaultState(), ...changes });

describe('configurator-state', () => {
  it('the default state has no problems, and takes a starting name', () => {
    expect(problemsOf(defaultState())).toEqual({});
    expect(defaultState('shop').name).toBe('shop');
  });

  it('withType drops the features the new type refuses and resets trustedTypes', () => {
    const widget = withType(state({ features: ['docker', 'markdown'] }), 'widget');
    expect(widget.features).toEqual(['docker']);
    expect(widget.trustedTypes).toBe(true);
    const extension = withType(widget, 'extension');
    expect(extension.features).toEqual([]);
    expect(extension.trustedTypes).toBe(false);
  });

  it('withType keeps the other options, so switching back restores them', () => {
    const back = withType(withType(state({ tailwind: true, i18n: ['fr'], surface: 'popup' }), 'widget'), 'webapp');
    expect(back.tailwind).toBe(true);
    expect(back.i18n).toEqual(['fr']);
    expect(back.surface).toBe('popup');
  });

  it('a bad or empty name is a problem, with the CLI\'s message', () => {
    expect(problemsOf(state({ name: '' })).name).toBe('A project name is required.');
    expect(problemsOf(state({ name: '   ' })).name).toBe('A project name is required.');
    expect(problemsOf(state({ name: 'My App' })).name).toBe('Use only lowercase letters, numbers, hyphens and underscores.');
  });

  it('language codes, global name and browsers are checked only for the type that uses them', () => {
    expect(problemsOf(state({ i18n: ['en', 'fr!'] })).i18n).toBe('Not a language code: fr!.');
    expect(problemsOf(state({ i18n: ['en', 'fr', 'fr', 'de', 'de', 'de'] })).i18n).toBe('Listed more than once: fr, de.');
    expect(problemsOf(state({ i18n: ['fr', 'FR'] }))).toEqual({});
    expect(problemsOf(state({ i18n: ['fr', 'fr', 'x!'] })).i18n).toBe('Not a language code: x!.');
    expect(problemsOf(withType(state({ i18n: ['fr', 'fr'] }), 'widget'))).toEqual({});
    expect(problemsOf(withType(state({ i18n: ['fr!'] }), 'widget'))).toEqual({});
    expect(problemsOf({ ...withType(defaultState(), 'widget'), globalName: '1x' }).globalName).toContain('JavaScript identifier');
    expect(problemsOf({ ...withType(defaultState(), 'widget'), globalName: 'Shop_1' })).toEqual({});
    expect(problemsOf(state({ globalName: '1x' }))).toEqual({});
    expect(problemsOf({ ...withType(defaultState(), 'extension'), browsers: [] }).browsers).toBe('Pick at least one browser.');
    expect(problemsOf(state({ browsers: [] }))).toEqual({});
  });

  it('activeFeatures: the picked ones the type takes', () => {
    expect(activeFeatures(state({ features: ['docker', 'markdown'] }))).toEqual(['docker', 'markdown']);
    expect(activeFeatures({ ...state({ features: ['docker', 'markdown'] }), type: 'widget' })).toEqual(['docker']);
  });

  it('buildOptionsOf: each type\'s own options, no Trusted Types for an extension', () => {
    expect(buildOptionsOf('webapp')).toEqual(['tailwind', 'i18n', 'generateSEOFiles', 'trustedTypes']);
    expect(buildOptionsOf('widget')).toEqual(['tailwind', 'trustedTypes', 'globalName', 'encapsulation']);
    expect(buildOptionsOf('extension')).toEqual(['tailwind', 'browsers']);
  });

  it('sameState compares the choices, not the keys\' order or the arrays\' identity', () => {
    const { name, ...rest } = defaultState();
    expect(sameState({ ...rest, name }, defaultState())).toBe(true);
    expect(sameState({ ...defaultState(), browsers: ['chrome', 'firefox'] }, defaultState())).toBe(true);
    expect(sameState({ ...defaultState(), browsers: ['chrome'] }, defaultState())).toBe(false);
    expect(sameState({ ...defaultState(), globalName: 'false' }, defaultState())).toBe(false);
  });

  it('parseLanguages splits on commas and spaces, without empties, and keeps duplicates for problemsOf()', () => {
    expect(parseLanguages('en, fr  de,,en')).toEqual(['en', 'fr', 'de', 'en']);
    expect(parseLanguages('  ')).toEqual([]);
  });

  it('widgetTagOf keeps a valid tag and fixes the others', () => {
    expect(widgetTagOf('nutin-configurator')).toBe('nutin-configurator');
    expect(widgetTagOf('foo')).toBe('foo-widget');
    expect(widgetTagOf('3d')).toBe('x-3d');
    expect(widgetTagOf('font-face')).toBe('font-face-widget');
  });
});

describe('configurator-state resetSection', () => {
  const changed = {
    ...withType(state({ name: 'shop', packageManager: 'bun', lang: 'js', surface: 'popup', features: ['docker'] }), 'widget'),
    tailwind: true, i18n: ['fr'], generateSEOFiles: true, trustedTypes: false, globalName: 'Shop', encapsulation: 'shadow', browsers: ['firefox'],
  };
  const defaults = defaultState('start');

  it('project: name, type, surface, language and package manager; a new type drops what it refuses and resets trustedTypes', () => {
    const reset = resetSection({ ...changed, features: ['docker', 'markdown'] }, 'project', defaults);
    expect([reset.name, reset.type, reset.surface, reset.lang, reset.packageManager]).toEqual(['start', 'webapp', 'side-panel', 'ts', 'npm']);
    expect(reset.features).toEqual(['docker', 'markdown']);
    expect(reset.trustedTypes).toBe(false);
    expect(reset.tailwind).toBe(true);
    const sameType = resetSection({ ...state({ name: 'x', trustedTypes: true }) }, 'project', defaults);
    expect(sameType.trustedTypes).toBe(true);
  });

  it('features: none, the rest kept', () => {
    const reset = resetSection(changed, 'features', defaults);
    expect(reset.features).toEqual([]);
    expect(reset.name).toBe('shop');
    expect(reset.tailwind).toBe(true);
  });

  it('build: the options\' defaults for the current type', () => {
    const reset = resetSection(changed, 'build', defaults);
    expect([reset.tailwind, reset.i18n, reset.generateSEOFiles, reset.globalName, reset.encapsulation, reset.browsers])
      .toEqual([false, [], false, false, 'light', ['chrome', 'firefox']]);
    expect(reset.trustedTypes).toBe(true);
    expect(reset.type).toBe('widget');
    expect(reset.features).toEqual(['docker']);
    expect(resetSection(state({ trustedTypes: true }), 'build', defaults).trustedTypes).toBe(false);
    reset.browsers.push('x');
    expect(defaults.browsers).toEqual(['chrome', 'firefox']);
  });

  it('all: a copy of the defaults', () => {
    const reset = resetSection(changed, 'all', defaults);
    expect(reset).toEqual(defaults);
    reset.features.push('docker');
    reset.i18n.push('x');
    reset.browsers.push('x');
    expect([defaults.features, defaults.i18n, defaults.browsers]).toEqual([[], [], ['chrome', 'firefox']]);
  });
});

describe('configurator-state isSectionDefault', () => {
  const defaults = defaultState('start');
  const start = defaultState('start');

  it('every section of the starting state is at its defaults, all included', () => {
    for (const section of ['project', 'features', 'build', 'all']) expect(isSectionDefault(start, section, defaults)).toBe(true);
  });

  it('a change only counts in its own section, and in all', () => {
    const named = { ...start, name: 'shop' };
    expect([isSectionDefault(named, 'project', defaults), isSectionDefault(named, 'build', defaults), isSectionDefault(named, 'all', defaults)])
      .toEqual([false, true, false]);
    expect(isSectionDefault({ ...start, features: ['docker'] }, 'features', defaults)).toBe(false);
    expect(isSectionDefault({ ...start, tailwind: true }, 'build', defaults)).toBe(false);
    expect(isSectionDefault(withType(start, 'widget'), 'project', defaults)).toBe(false);
  });

  it('only what the type shows counts', () => {
    expect(isSectionDefault({ ...start, surface: 'popup', globalName: 'Shop', browsers: [] }, 'all', defaults)).toBe(true);
    expect(isSectionDefault({ ...start, features: ['markdown'], type: 'widget' }, 'features', defaults)).toBe(true);
    const widget = withType(start, 'widget');
    expect(isSectionDefault(widget, 'build', defaults)).toBe(true);
    expect(isSectionDefault({ ...widget, trustedTypes: false }, 'build', defaults)).toBe(false);
    expect(isSectionDefault({ ...withType(start, 'extension'), surface: 'popup' }, 'project', defaults)).toBe(false);
  });
});
