import { buildConfigSnippet } from '#root/dist/src/app/model/config-snippet.js';
import { defaultState, withType } from '#root/dist/src/app/model/configurator-state.js';

const state = (changes = {}) => ({ ...defaultState(), ...changes });

describe('config-snippet', () => {
  it('nothing changed: no snippet, for every type', () => {
    expect(buildConfigSnippet(defaultState())).toBe(null);
    expect(buildConfigSnippet(withType(defaultState(), 'extension'))).toBe(null);
    expect(buildConfigSnippet(withType(defaultState(), 'widget'))).toBe(null);
  });

  it('web app: only the changed top-level keys', () => {
    expect(buildConfigSnippet(state({ tailwind: true, i18n: ['en', 'fr'], generateSEOFiles: true, trustedTypes: true }))).toBe([
      '// nutin.config.js: only the keys to change',
      'export default {',
      '  tailwind: true,',
      "  i18n: ['en', 'fr'],",
      '  generateSEOFiles: true,',
      '  trustedTypes: true,',
      '  // …keep the other keys',
      '}',
    ].join('\n'));
  });

  it('widget: trustedTypes defaults to true, so turning it off is the change; widget keys go in their block', () => {
    const widget = { ...withType(defaultState(), 'widget'), trustedTypes: false, globalName: 'Shop', encapsulation: 'shadow' };
    expect(buildConfigSnippet(widget)).toBe([
      '// nutin.config.js: only the keys to change',
      'export default {',
      '  trustedTypes: false,',
      '  widget: {',
      "    globalName: 'Shop',",
      "    encapsulation: 'shadow',",
      '    // …keep the other widget keys',
      '  },',
      '  // …keep the other keys',
      '}',
    ].join('\n'));
  });

  it('extension: browsers in its block', () => {
    const extension = { ...withType(defaultState(), 'extension'), browsers: ['firefox'] };
    expect(buildConfigSnippet(extension)).toContain("  extension: {\n    browsers: ['firefox'],\n    // …keep the other extension keys\n  },");
  });

  it('keys a type does not get are left out, even when set', () => {
    const extension = { ...withType(state({ i18n: ['fr'], generateSEOFiles: true, globalName: 'X', encapsulation: 'shadow' }), 'extension') };
    expect(buildConfigSnippet(extension)).toBe(null);
    const webapp = state({ browsers: ['chrome'], encapsulation: 'shadow' });
    expect(buildConfigSnippet(webapp)).toBe(null);
  });
});
