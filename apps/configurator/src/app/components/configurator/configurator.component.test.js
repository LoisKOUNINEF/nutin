import { ConfiguratorComponent } from '#root/dist/src/app/components/configurator/configurator.component.js';

function mount(config = {}) {
  const target = document.createElement('div');
  document.body.appendChild(target);
  const configurator = new ConfiguratorComponent(target, config);
  configurator.render();
  const root = configurator.getElement();
  // Every block's lines, in order (create, features, config, run).
  const commands = () => [...root.querySelectorAll('pre')].map((pre) => pre.textContent).join('\n');
  const nameInput = () => root.querySelector('[data-field="name"]');
  return { configurator, root, commands, nameInput, cleanup: () => { configurator.destroy(); target.remove(); } };
}

describe('ConfiguratorComponent', () => {
  it('starts from the name attribute, my-nutin-app without one', () => {
    const plain = mount();
    const named = mount({ name: 'shop' });
    try {
      expect(plain.commands().split('\n')[0]).toBe('npx @nutin/cli my-nutin-app -p npm');
      expect(named.commands().split('\n')[0]).toBe('npx @nutin/cli shop -p npm');
    } finally {
      plain.cleanup();
      named.cleanup();
    }
  });

  it('Reset all goes back to the name attribute\'s starting name, and the output follows', () => {
    const { root, commands, nameInput, cleanup } = mount({ name: 'shop' });
    try {
      nameInput().value = 'blog';
      nameInput().dispatchEvent(new Event('input', { bubbles: true }));
      root.querySelector('[data-event="click:_reset:all"]').click();
      expect(nameInput().value).toBe('shop');
      expect(commands().split('\n')[0]).toBe('npx @nutin/cli shop -p npm');
    } finally {
      cleanup();
    }
  });

  it('a form change updates the output', () => {
    const { root, commands, nameInput, cleanup } = mount();
    try {
      nameInput().value = 'blog';
      nameInput().dispatchEvent(new Event('input', { bubbles: true }));
      expect(commands().split('\n')[1]).toBe('cd blog');
      root.querySelector('[data-field="type"]').value = 'widget';
      root.querySelector('[data-field="type"]').dispatchEvent(new Event('input', { bubbles: true }));
      expect(commands().split('\n')[0]).toBe('npx @nutin/cli blog -p npm --type widget');
    } finally {
      cleanup();
    }
  });

  it('an attribute change re-renders from the visitor\'s choices; a new name replaces the typed one', () => {
    const { configurator, root, commands, nameInput, cleanup } = mount();
    try {
      root.querySelector('[data-field="lang"]').value = 'js';
      root.querySelector('[data-field="lang"]').dispatchEvent(new Event('input', { bubbles: true }));
      configurator.onConfigChanged({ docsUrl: 'https://docs.example/' }, ['docsUrl']);
      expect(root.querySelector('[data-field="lang"]').value).toBe('js');
      expect(root.querySelector('[data-type-doc]').getAttribute('href')).toBe('https://docs.example/docs/cli/create-a-web-app');
      configurator.onConfigChanged({ name: 'shop' }, ['name']);
      expect(nameInput().value).toBe('shop');
      expect(commands().split('\n')[0]).toBe('npx @nutin/cli shop -p npm --js-only');
    } finally {
      cleanup();
    }
  });

  it('a new type, language or package manager dispatches one bubbling projectchange; other changes and the same values don\'t', () => {
    const { root, nameInput, cleanup } = mount();
    const events = [];
    const listener = (event) => events.push(event.detail);
    document.body.addEventListener('projectchange', listener);
    const pick = (field, value) => {
      root.querySelector(`[data-field="${field}"]`).value = value;
      root.querySelector(`[data-field="${field}"]`).dispatchEvent(new Event('input', { bubbles: true }));
    };
    try {
      nameInput().value = 'blog';
      nameInput().dispatchEvent(new Event('input', { bubbles: true }));
      root.querySelector('[data-field="features"]').click();
      expect(events).toEqual([]);

      pick('packageManager', 'pnpm');
      pick('packageManager', 'pnpm');
      pick('lang', 'js');
      pick('type', 'widget');
      expect(events).toEqual([
        { choices: { type: 'webapp', lang: 'ts', packageManager: 'pnpm' }, changed: ['packageManager'] },
        { choices: { type: 'webapp', lang: 'js', packageManager: 'pnpm' }, changed: ['lang'] },
        { choices: { type: 'widget', lang: 'js', packageManager: 'pnpm' }, changed: ['type'] },
      ]);

      // A reset brings back every default at once: one event.
      root.querySelector('[data-event="click:_reset:all"]').click();
      expect(events.length).toBe(4);
      expect(events[3]).toEqual({ choices: { type: 'webapp', lang: 'ts', packageManager: 'npm' }, changed: ['type', 'lang', 'packageManager'] });
    } finally {
      document.body.removeEventListener('projectchange', listener);
      cleanup();
    }
  });

  it('docs links default to nutin.dev, and docs-url="" links to the host\'s own /docs', () => {
    const plain = mount();
    const host = mount({ docsUrl: '' });
    try {
      expect(plain.root.querySelector('[data-type-doc]').getAttribute('href')).toBe('https://www.nutin.dev/docs/cli/create-a-web-app');
      expect(host.root.querySelector('[data-type-doc]').getAttribute('href')).toBe('/docs/cli/create-a-web-app');
    } finally {
      plain.cleanup();
      host.cleanup();
    }
  });

  it('each instance gets its own ids', () => {
    const one = mount();
    const two = mount();
    try {
      expect(one.nameInput().id === two.nameInput().id).toBe(false);
    } finally {
      one.cleanup();
      two.cleanup();
    }
  });
});
