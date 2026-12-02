import { ConfiguratorOutputComponent } from '#root/dist/src/app/components/configurator-output/configurator-output.component.js';
import { defaultState } from '#root/dist/src/app/model/configurator-state.js';

function mount(state = defaultState()) {
  const target = document.createElement('div');
  document.body.appendChild(target);
  const output = new ConfiguratorOutputComponent(target, { state, uid: 'cfg-test' });
  output.render();
  const root = output.getElement();
  const blocks = () => [...root.querySelectorAll('pre')].map((pre) => pre.textContent);
  const status = () => root.querySelector('[data-status]').textContent;
  return { output, root, blocks, status, cleanup: () => { output.destroy(); target.remove(); } };
}

// navigator.clipboard for one test: jsdom has none.
function withClipboard(writeText, run) {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  return run().finally(() => { delete navigator.clipboard; });
}

describe('ConfiguratorOutputComponent', () => {
  it('shows the commands, and no config block while nothing changed', () => {
    const { blocks, cleanup } = mount();
    try {
      expect(blocks()).toEqual(['npx @nutin/cli my-nutin-app -p npm\ncd my-nutin-app\nnpm run serve']);
    } finally {
      cleanup();
    }
  });

  it('show() re-renders for a new state, with the config block when keys change', () => {
    const { output, blocks, cleanup } = mount();
    try {
      output.show({ ...defaultState(), trustedTypes: true });
      expect(blocks().length).toBe(2);
      expect(blocks()[1]).toContain('trustedTypes: true,');
      expect([...output.getElement().querySelectorAll('pre code')].map((code) => code.dataset.language)).toEqual(['bash', 'javascript']);
    } finally {
      cleanup();
    }
  });

  it('a state with problems shows no commands', () => {
    const { root, blocks, cleanup } = mount({ ...defaultState(), name: '' });
    try {
      expect(blocks()).toEqual([]);
      expect(root.textContent).toContain('Fix the fields marked above');
    } finally {
      cleanup();
    }
  });

  it('copy writes the block\'s text and says so', async () => {
    const { root, status, cleanup } = mount({ ...defaultState(), tailwind: true });
    const written = [];
    try {
      await withClipboard(async (text) => { written.push(text); }, async () => {
        root.querySelector('[data-event="click:_copy:commands"]').click();
        await Promise.resolve(); await Promise.resolve();
        expect(status()).toBe('Copied the commands.');
        root.querySelector('[data-event="click:_copy:config"]').click();
        await Promise.resolve(); await Promise.resolve();
        expect(status()).toBe('Copied the nutin.config.js changes.');
      });
      expect(written[0].startsWith('npx @nutin/cli my-nutin-app -p npm\n')).toBe(true);
      expect(written[1]).toContain('tailwind: true,');
    } finally {
      cleanup();
    }
  });

  it('a failed copy (no clipboard, or refused) asks to copy by hand', async () => {
    const { root, status, cleanup } = mount();
    try {
      root.querySelector('button').click();
      await new Promise((resolve) => setTimeout(resolve));
      expect(status()).toBe('Couldn\'t copy: select the text and copy it.');
      await withClipboard(() => Promise.reject(new Error('denied')), async () => {
        root.querySelector('[data-status]').textContent = '';
        root.querySelector('button').click();
        await new Promise((resolve) => setTimeout(resolve));
        expect(status()).toBe('Couldn\'t copy: select the text and copy it.');
      });
    } finally {
      cleanup();
    }
  });
});
