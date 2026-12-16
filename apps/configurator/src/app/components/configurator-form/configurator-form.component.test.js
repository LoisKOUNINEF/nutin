import { ConfiguratorFormComponent } from '#root/dist/src/app/components/configurator-form/configurator-form.component.js';
import { buildOptionsOf, defaultState, withType } from '#root/dist/src/app/model/configurator-state.js';
import { PROJECT_TYPES } from '#root/dist/src/app/model/cli-options.js';

// A rendered form and the states it reports.
function mount(state = defaultState(), defaults = defaultState()) {
  const target = document.createElement('div');
  document.body.appendChild(target);
  const changes = [];
  const form = new ConfiguratorFormComponent(target, { state, defaults, uid: 'cfg-test', docsUrl: 'https://docs.example', onChange: (next) => changes.push(next) });
  form.render();
  const root = form.getElement();
  const field = (name, value) => root.querySelector(value === undefined ? `[data-field="${name}"]` : `[data-field="${name}"][value="${value}"]`);
  const input = (element) => element.dispatchEvent(new Event('input', { bubbles: true }));
  const last = () => changes[changes.length - 1];
  const shown = (selector) => !root.querySelector(selector).closest('[hidden]');
  return { form, root, field, input, last, shown, changes, cleanup: () => { form.destroy(); target.remove(); } };
}

describe('ConfiguratorFormComponent', () => {
  it('renders from the state: values, checked choices and the type\'s own fields only', () => {
    const { field, shown, root, cleanup } = mount({ ...defaultState('shop'), packageManager: 'pnpm' });
    try {
      expect(field('name').value).toBe('shop');
      expect(field('type').value).toBe('webapp');
      expect(field('packageManager').value).toBe('pnpm');
      expect(shown('[data-field="i18n"]')).toBe(true);
      expect(shown('[data-field="surface"]')).toBe(false);
      expect(shown('[data-field="globalName"]')).toBe(false);
      expect(root.querySelector('[data-type-doc]').getAttribute('href')).toBe('https://docs.example/docs/cli/create-a-web-app');
      expect(root.querySelector('[data-feature-note="docker"]').textContent).toBe('An nginx image with security headers.');
    } finally {
      cleanup();
    }
  });

  it('ids carry the uid, so two forms on a page stay apart', () => {
    const { field, cleanup } = mount();
    try {
      expect(field('name').id).toBe('cfg-test-name');
      expect(field('type').id).toBe('cfg-test-type');
    } finally {
      cleanup();
    }
  });

  it('the type and encapsulation selects show only the chosen option\'s hint, updated as it changes', () => {
    const { field, input, last, root, cleanup } = mount();
    const hint = (name) => root.querySelector(`[data-${name}-hint]`).textContent;
    try {
      expect(hint('type')).toBe('Router, views, i18n and SEO pages.');
      expect(field('type').getAttribute('aria-describedby')).toBe('cfg-test-type-hint');
      field('type').value = 'widget';
      input(field('type'));
      expect(hint('type')).toBe('Custom elements other sites embed with one script.');
      expect(hint('encapsulation')).toBe('Styles scoped under the tag.');
      field('encapsulation').value = 'shadow';
      input(field('encapsulation'));
      expect(last().encapsulation).toBe('shadow');
      expect(hint('encapsulation')).toBe('The host page\'s styles can\'t reach in.');
      field('encapsulation').value = 'both';
      input(field('encapsulation'));
      expect(last().encapsulation).toBe('both');
      expect(hint('encapsulation')).toBe('Two files: widget.js (light DOM) and widget.shadow.js; a host page loads one.');
      root.querySelector('[data-event="click:_reset:all"]').click();
      expect([field('type').value, hint('type'), field('encapsulation').value, hint('encapsulation')])
        .toEqual(['webapp', 'Router, views, i18n and SEO pages.', 'light', 'Styles scoped under the tag.']);
    } finally {
      cleanup();
    }
  });

  it('typing reports the whole state, and a bad name shows the CLI\'s message', () => {
    const { field, input, last, root, cleanup } = mount();
    try {
      field('name').value = 'My App';
      input(field('name'));
      expect(last().name).toBe('My App');
      expect(root.querySelector('[data-problem="name"]').textContent).toBe('Use only lowercase letters, numbers, hyphens and underscores.');
      expect(field('name').getAttribute('aria-invalid')).toBe('true');
      field('name').value = ' shop ';
      input(field('name'));
      expect(last().name).toBe('shop');
      expect(root.querySelector('[data-problem="name"]').textContent).toBe('');
      expect(field('name').hasAttribute('aria-invalid')).toBe(false);
    } finally {
      cleanup();
    }
  });

  it('switching to extension: its fields show, refused features are unchecked and disabled with the CLI\'s reason, a11y stays', () => {
    const { field, input, last, shown, root, cleanup } = mount({ ...defaultState(), features: ['docker', 'markdown', 'a11y'] });
    try {
      field('type').value = 'extension';
      input(field('type'));
      expect(last().type).toBe('extension');
      expect(last().features).toEqual(['a11y']);
      expect(field('features', 'a11y').checked).toBe(true);
      expect(field('features', 'a11y').disabled).toBe(false);
      expect(root.querySelector('[data-feature-note="a11y"]').textContent).toBe('Accessible elements on the app\'s own sanitizer and Trusted Types policy.');
      expect(field('features', 'docker').checked).toBe(false);
      expect(field('features', 'docker').disabled).toBe(true);
      expect(root.querySelector('[data-feature-note="docker"]').textContent).toBe('Not for a browser extension: an extension has no server to containerize.');
      expect(shown('[data-field="surface"]')).toBe(true);
      expect(shown('[data-field="browsers"]')).toBe(true);
      expect(shown('[data-field="i18n"]')).toBe(false);
      expect(root.querySelector('[data-type-doc]').textContent).toBe('How do I create a browser extension?');
    } finally {
      cleanup();
    }
  });

  it('switching to widget: trustedTypes takes its default, docker stays, the starter tag shows', () => {
    const { field, input, last, shown, root, cleanup } = mount({ ...defaultState('shop'), features: ['docker'] });
    try {
      field('type').value = 'widget';
      input(field('type'));
      expect(last().trustedTypes).toBe(true);
      expect(field('trustedTypes').checked).toBe(true);
      expect(last().features).toEqual(['docker']);
      expect(field('features', 'markdown').disabled).toBe(true);
      expect(shown('[data-tag]')).toBe(true);
      expect(root.querySelector('[data-tag]').textContent).toBe('<shop-widget>');
    } finally {
      cleanup();
    }
  });

  it('options: languages are parsed, an empty global name is false, browsers are the checked ones', () => {
    const { field, input, last, root, cleanup } = mount();
    try {
      field('i18n').value = 'en, fr  fr';
      input(field('i18n'));
      expect(last().i18n).toEqual(['en', 'fr', 'fr']);
      expect(root.querySelector('[data-problem="i18n"]').textContent).toBe('Listed more than once: fr.');
      expect(field('i18n').getAttribute('aria-invalid')).toBe('true');
      field('i18n').value = 'en, fr';
      input(field('i18n'));
      expect(last().i18n).toEqual(['en', 'fr']);
      expect(root.querySelector('[data-problem="i18n"]').textContent).toBe('');
      expect(field('i18n').hasAttribute('aria-invalid')).toBe(false);
      field('i18n').value = 'en, f!';
      input(field('i18n'));
      expect(root.querySelector('[data-problem="i18n"]').textContent).toBe('Not a language code: f!.');
      field('tailwind').checked = true;
      input(field('tailwind'));
      expect(last().tailwind).toBe(true);
      expect(last().globalName).toBe(false);
      field('globalName').value = 'Shop';
      field('browsers', 'chrome').checked = false;
      input(field('globalName'));
      expect(last().globalName).toBe('Shop');
      expect(last().browsers).toEqual(['firefox']);
    } finally {
      cleanup();
    }
  });

  it('renders every non-default choice checked, and reads it back unchanged', () => {
    const state = {
      ...defaultState('shop'), packageManager: 'bun', lang: 'js', type: 'widget', surface: 'popup', features: ['docker'],
      tailwind: true, i18n: ['en', 'fr'], generateSEOFiles: true, trustedTypes: false, globalName: 'Shop', encapsulation: 'shadow', browsers: ['firefox'],
    };
    const { field, input, changes, cleanup } = mount(state);
    try {
      expect(field('lang').value).toBe('js');
      expect(field('surface').value).toBe('popup');
      expect(field('features', 'docker').checked).toBe(true);
      expect(field('tailwind').checked).toBe(true);
      expect(field('i18n').value).toBe('en, fr');
      expect(field('generateSEOFiles').checked).toBe(true);
      expect(field('trustedTypes').checked).toBe(false);
      expect(field('globalName').value).toBe('Shop');
      expect(field('encapsulation').value).toBe('shadow');
      expect(field('browsers', 'chrome').checked).toBe(false);
      // Read back, the form is the same state: no change to report.
      input(field('name'));
      expect(changes).toEqual([]);
    } finally {
      cleanup();
    }
  });

  it('the three sections start folded, each with its choices under its title, updated as they change', () => {
    const { field, input, root, cleanup } = mount();
    const summary = (section) => root.querySelector(`[data-summary="${section}"]`);
    try {
      const sections = [...root.querySelectorAll('details')];
      expect(sections.length).toBe(3);
      expect(sections.some((section) => section.open)).toBe(false);
      expect(summary('project').textContent).toBe('my-nutin-app · Web app · TypeScript · npm');
      expect(summary('features').textContent).toBe('None');
      expect(summary('build').textContent).toBe('Defaults');
      field('features', 'docker').checked = true;
      input(field('features', 'docker'));
      expect(summary('features').textContent).toBe('Docker');
      field('name').value = 'Bad Name';
      input(field('name'));
      expect(summary('project').textContent).toBe('Bad Name · Web app · TypeScript · npm · needs a fix');
      expect(summary('project').classList.contains('nutin-configurator__section-choices--problem')).toBe(true);
      expect(summary('build').classList.contains('nutin-configurator__section-choices--problem')).toBe(false);
    } finally {
      cleanup();
    }
  });

  it('the default name is the placeholder, and an emptied field falls back to it', () => {
    const { field, input, last, root, cleanup } = mount();
    try {
      expect(field('name').value).toBe('');
      expect(field('name').placeholder).toBe('my-nutin-app');
      field('name').value = 'shop';
      input(field('name'));
      expect(last().name).toBe('shop');
      field('name').value = '   ';
      input(field('name'));
      expect(last().name).toBe('my-nutin-app');
      expect(root.querySelector('[data-problem="name"]').textContent).toBe('');
    } finally {
      cleanup();
    }
  });

  it('each section\'s Reset puts its own controls back to the defaults, and says so', () => {
    const { field, input, last, root, cleanup } = mount();
    const click = (section) => root.querySelector(`[data-event="click:_reset:${section}"]`).click();
    // The non-empty messages, by the Reset they sit next to.
    const status = () => Object.fromEntries([...root.querySelectorAll('[data-reset-status]')]
      .filter((element) => element.textContent).map((element) => [element.dataset.resetStatus, element.textContent]));
    try {
      field('name').value = 'shop';
      input(field('name'));
      field('packageManager').value = 'bun';
      input(field('packageManager'));
      field('features', 'docker').checked = true;
      input(field('features', 'docker'));
      field('tailwind').checked = true;
      field('i18n').value = 'en, fr';
      input(field('i18n'));
      field('type').value = 'widget';
      input(field('type'));
      field('globalName').value = 'Shop';
      input(field('globalName'));

      click('features');
      expect(last().features).toEqual([]);
      expect(field('features', 'docker').checked).toBe(false);
      expect(last().name).toBe('shop');
      expect(status()).toEqual({ features: 'Features reset to defaults.' });
      expect(root.querySelector('[data-reset-status="features"]').parentElement.contains(root.querySelector('[data-reset="features"]'))).toBe(true);

      click('build');
      expect([last().tailwind, last().i18n, last().globalName, last().trustedTypes]).toEqual([false, [], false, true]);
      expect([field('tailwind').checked, field('i18n').value, field('globalName').value, field('trustedTypes').checked]).toEqual([false, '', '', true]);
      expect(last().type).toBe('widget');
      expect(status()).toEqual({ build: 'Build options reset to defaults.' });

      click('project');
      expect([last().name, last().type, last().packageManager]).toEqual(['my-nutin-app', 'webapp', 'npm']);
      expect([field('name').value, field('type').value, field('packageManager').value]).toEqual(['', 'webapp', 'npm']);
      expect(last().trustedTypes).toBe(false);
      expect(field('trustedTypes').checked).toBe(false);
      expect(root.querySelector('[data-field="i18n"]').closest('[hidden]')).toBe(null);
      expect(root.querySelector('[data-summary="project"]').textContent).toBe('my-nutin-app · Web app · TypeScript · npm');

      field('lang').value = 'js';
      input(field('lang'));
      expect(status()).toEqual({});
    } finally {
      cleanup();
    }
  });

  it('Reset all goes back to the starting state, the starting name included', () => {
    const start = defaultState('shop');
    const { field, input, last, root, cleanup } = mount(start, start);
    try {
      field('name').value = 'other';
      input(field('name'));
      field('features', 'markdown').checked = true;
      field('generateSEOFiles').checked = true;
      field('browsers', 'chrome').checked = false;
      input(field('features', 'markdown'));
      root.querySelector('[data-event="click:_reset:all"]').click();
      expect(last()).toEqual(start);
      expect(last()).not.toBe(start);
      expect([field('name').value, field('features', 'markdown').checked, field('generateSEOFiles').checked, field('browsers', 'chrome').checked])
        .toEqual(['shop', false, false, true]);
      expect([...root.querySelectorAll('[data-reset-status]')].map((element) => element.textContent))
        .toEqual(['', '', '', 'All choices reset to defaults.']);
      expect(root.querySelectorAll('details')[0].querySelector('[data-event="click:_reset:project"]').textContent).toBe('Reset project to defaults');
    } finally {
      cleanup();
    }
  });

  it('shows exactly the build options the type offers (buildOptionsOf(), from its generated nutin.config.js)', () => {
    for (const type of PROJECT_TYPES) {
      const { root, cleanup } = mount(withType(defaultState(), type));
      try {
        const build = root.querySelectorAll('details')[2];
        const shown = [...new Set([...build.querySelectorAll('[data-field]')].filter((input) => !input.closest('[hidden]')).map((input) => input.dataset.field))];
        expect(shown.sort()).toEqual(buildOptionsOf(type).sort());
      } finally {
        cleanup();
      }
    }
  });

  it('a Reset is disabled while its section shows its defaults, and its reset moves the focus to the section\'s title', () => {
    const { field, input, root, cleanup } = mount();
    const button = (section) => root.querySelector(`[data-reset="${section}"]`);
    const disabled = () => ['project', 'features', 'build', 'all'].map((section) => button(section).disabled);
    try {
      expect(disabled()).toEqual([true, true, true, true]);
      field('tailwind').checked = true;
      input(field('tailwind'));
      expect(disabled()).toEqual([true, true, false, false]);
      field('features', 'docker').checked = true;
      input(field('features', 'docker'));
      expect(disabled()).toEqual([true, false, false, false]);

      button('build').focus();
      button('build').click();
      expect(disabled()).toEqual([true, false, true, false]);
      expect(document.activeElement).toBe(root.querySelectorAll('summary')[2]);

      button('all').click();
      expect(disabled()).toEqual([true, true, true, true]);
      expect(document.activeElement).toBe(root.querySelectorAll('summary')[0]);
    } finally {
      cleanup();
    }
  });

  it('a hidden option doesn\'t enable a Reset: a widget\'s global name, once back to a web app', () => {
    const { field, input, root, cleanup } = mount();
    try {
      field('type').value = 'widget';
      input(field('type'));
      field('globalName').value = 'Shop';
      input(field('globalName'));
      expect(root.querySelector('[data-reset="build"]').disabled).toBe(false);
      field('type').value = 'webapp';
      input(field('type'));
      expect(root.querySelector('[data-reset="build"]').disabled).toBe(true);
      expect(root.querySelector('[data-reset="project"]').disabled).toBe(true);
    } finally {
      cleanup();
    }
  });

  it('an input that changes no choice reports nothing (a trailing separator or space)', () => {
    const { field, input, changes, cleanup } = mount();
    try {
      field('i18n').value = 'en';
      input(field('i18n'));
      expect(changes.length).toBe(1);
      field('i18n').value = 'en, ';
      input(field('i18n'));
      field('name').value = 'my-nutin-app ';
      input(field('name'));
      expect(changes.length).toBe(1);
      field('i18n').value = 'en, fr';
      input(field('i18n'));
      expect(changes.length).toBe(2);
    } finally {
      cleanup();
    }
  });
});
