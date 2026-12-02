import { defaultState, parseLanguages, problemsOf, withType } from '#root/dist/src/app/model/configurator-state.js';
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
    expect(problemsOf(withType(state({ i18n: ['fr!'] }), 'widget'))).toEqual({});
    expect(problemsOf({ ...withType(defaultState(), 'widget'), globalName: '1x' }).globalName).toContain('JavaScript identifier');
    expect(problemsOf({ ...withType(defaultState(), 'widget'), globalName: 'Shop_1' })).toEqual({});
    expect(problemsOf(state({ globalName: '1x' }))).toEqual({});
    expect(problemsOf({ ...withType(defaultState(), 'extension'), browsers: [] }).browsers).toBe('Pick at least one browser.');
    expect(problemsOf(state({ browsers: [] }))).toEqual({});
  });

  it('parseLanguages splits on commas and spaces, without empties or duplicates', () => {
    expect(parseLanguages('en, fr  de,,en')).toEqual(['en', 'fr', 'de']);
    expect(parseLanguages('  ')).toEqual([]);
  });

  it('widgetTagOf keeps a valid tag and fixes the others', () => {
    expect(widgetTagOf('nutin-configurator')).toBe('nutin-configurator');
    expect(widgetTagOf('foo')).toBe('foo-widget');
    expect(widgetTagOf('3d')).toBe('x-3d');
    expect(widgetTagOf('font-face')).toBe('font-face-widget');
  });
});
