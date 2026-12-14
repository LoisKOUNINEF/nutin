import { sectionChoices, sectionHasProblem } from '#root/dist/src/app/model/summaries.js';
import { defaultState, problemsOf, withType } from '#root/dist/src/app/model/configurator-state.js';

const state = (changes = {}) => ({ ...defaultState(), ...changes });

describe('summaries', () => {
  it('project: name, type, surface for extensions, language, package manager', () => {
    expect(sectionChoices(defaultState(), 'project')).toEqual(['my-nutin-app', 'Web app', 'TypeScript', 'npm']);
    expect(sectionChoices(withType(state({ surface: 'popup', lang: 'js', packageManager: 'bun' }), 'extension'), 'project'))
      .toEqual(['my-nutin-app', 'Browser extension', 'Popup', 'JavaScript', 'Bun']);
  });

  it('features: the picked ones the type takes, else None', () => {
    expect(sectionChoices(defaultState(), 'features')).toEqual(['None']);
    expect(sectionChoices(state({ features: ['docker', 'markdown'] }), 'features')).toEqual(['Docker', 'Markdown pages']);
    expect(sectionChoices({ ...state({ features: ['markdown'] }), type: 'widget' }, 'features')).toEqual(['None']);
  });

  it('build options: what differs from the generated config, for the type, else Defaults', () => {
    expect(sectionChoices(defaultState(), 'build')).toEqual(['Defaults']);
    expect(sectionChoices(state({ tailwind: true, i18n: ['en', 'fr'], generateSEOFiles: true, trustedTypes: true }), 'build'))
      .toEqual(['Tailwind CSS', 'SEO files', 'Trusted Types', 'i18n: en, fr']);
    expect(sectionChoices({ ...withType(defaultState(), 'widget'), encapsulation: 'shadow', globalName: 'Shop', i18n: ['fr'] }, 'build'))
      .toEqual(['Shadow DOM', 'Global: Shop']);
    expect(sectionChoices({ ...withType(defaultState(), 'widget'), encapsulation: 'both' }, 'build')).toEqual(['Light + Shadow DOM']);
    expect(sectionChoices({ ...withType(defaultState(), 'extension'), browsers: ['firefox'] }, 'build')).toEqual(['Firefox only']);
    expect(sectionChoices({ ...withType(defaultState(), 'extension'), browsers: [] }, 'build')).toEqual(['No browser']);
  });

  it('build options: a widget without Trusted Types says so; an extension isn\'t offered them', () => {
    expect(sectionChoices({ ...withType(defaultState(), 'widget'), trustedTypes: false }, 'build')).toEqual(['Trusted Types off']);
    expect(sectionChoices({ ...withType(defaultState(), 'extension'), trustedTypes: true }, 'build')).toEqual(['Defaults']);
  });

  it('a problem is flagged on its own section only', () => {
    const badName = problemsOf(state({ name: 'Bad Name' }));
    expect(sectionHasProblem(badName, 'project')).toBe(true);
    expect(sectionHasProblem(badName, 'build')).toBe(false);
    expect(sectionHasProblem(problemsOf(state({ i18n: ['f!'] })), 'build')).toBe(true);
    expect(sectionHasProblem(problemsOf(defaultState()), 'features')).toBe(false);
  });
});
