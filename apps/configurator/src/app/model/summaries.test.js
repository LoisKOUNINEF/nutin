import { sectionChoices, sectionHasProblem } from '#root/dist/src/app/model/summaries.js';
import { defaultState, withType } from '#root/dist/src/app/model/configurator-state.js';

const state = (changes = {}) => ({ ...defaultState(), ...changes });

describe('summaries', () => {
  it('project: name, type, surface for extensions, language, package manager', () => {
    expect(sectionChoices(defaultState(), 'project')).toEqual(['my-nutin-app', 'Web app', 'TypeScript', 'npm']);
    expect(sectionChoices(withType(state({ surface: 'popup', lang: 'js', packageManager: 'bun' }), 'extension'), 'project'))
      .toEqual(['my-nutin-app', 'Browser extension', 'Popup', 'JavaScript', 'Bun']);
    expect(sectionChoices(state({ name: '' }), 'project')[0]).toBe('no name');
  });

  it('features: the picked ones the type takes, else None', () => {
    expect(sectionChoices(defaultState(), 'features')).toEqual(['None']);
    expect(sectionChoices(state({ features: ['docker', 'markdown'] }), 'features')).toEqual(['Docker', 'Markdown pages']);
    expect(sectionChoices({ ...state({ features: ['markdown'] }), type: 'widget' }, 'features')).toEqual(['None']);
  });

  it('build options: what differs from the generated config, for the type, else Defaults', () => {
    expect(sectionChoices(defaultState(), 'build')).toEqual(['Defaults']);
    expect(sectionChoices(state({ tailwind: true, i18n: ['en', 'fr'], generateSEOFiles: true, trustedTypes: true }), 'build'))
      .toEqual(['Tailwind CSS', 'Languages: en, fr', 'SEO files', 'Trusted Types']);
    expect(sectionChoices({ ...withType(defaultState(), 'widget'), encapsulation: 'shadow', globalName: 'Shop', i18n: ['fr'] }, 'build'))
      .toEqual(['Shadow DOM', 'Global: Shop']);
    expect(sectionChoices({ ...withType(defaultState(), 'extension'), browsers: ['firefox'] }, 'build')).toEqual(['Firefox only']);
    expect(sectionChoices({ ...withType(defaultState(), 'extension'), browsers: [] }, 'build')).toEqual(['No browser']);
  });

  it('a problem is flagged on its own section only', () => {
    expect(sectionHasProblem(state({ name: 'Bad Name' }), 'project')).toBe(true);
    expect(sectionHasProblem(state({ name: 'Bad Name' }), 'build')).toBe(false);
    expect(sectionHasProblem(state({ i18n: ['f!'] }), 'build')).toBe(true);
    expect(sectionHasProblem(defaultState(), 'features')).toBe(false);
  });
});
