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
  it('shows create and run, and no features or config block while there are none', () => {
    const { root, blocks, cleanup } = mount();
    try {
      expect(blocks()).toEqual(['npx @nutin/cli my-nutin-app -p npm', 'cd my-nutin-app\nnpm run dev # watch mode, port 9090. --port to use another port.']);
      expect([...root.querySelectorAll('h3')].map((h) => h.textContent)).toEqual(['Create the project', 'Run the project']);
    } finally {
      cleanup();
    }
  });

  it('show() re-renders for a new state: create, features, config, run, in that order', () => {
    const { output, blocks, cleanup } = mount();
    try {
      output.show({ ...defaultState(), trustedTypes: true, features: ['docker'] });
      const root = output.getElement();
      expect([...root.querySelectorAll('h3')].map((h) => h.textContent)).toEqual(['Create the project', 'Add features', 'Configure the project', 'Run the project']);
      expect(blocks()[1]).toBe('cd my-nutin-app\ngit add -A && git commit -m "Initial commit"\nnpx @nutin/cli add docker');
      expect(blocks()[2]).toContain('trustedTypes: true,');
      expect(blocks()[3]).toBe('npm run dev # watch mode, port 9090. --port to use another port.');
      expect([...root.querySelectorAll('pre code')].map((code) => code.dataset.language)).toEqual(['bash', 'bash', 'javascript', 'bash']);
      // Each <pre> is labelled by its own title.
      expect([...root.querySelectorAll('pre')].map((pre) => root.querySelector(`#${pre.getAttribute('aria-labelledby')}`).textContent))
        .toEqual(['Create the project', 'Add features', 'Configure the project', 'Run the project']);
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
    const { root, status, cleanup } = mount({ ...defaultState(), tailwind: true, features: ['docker'] });
    const written = [];
    const copy = async (key) => {
      root.querySelector(`[data-event="click:_copy:${key}"]`).click();
      await Promise.resolve(); await Promise.resolve();
      return status();
    };
    try {
      await withClipboard(async (text) => { written.push(text); }, async () => {
        expect(await copy('create')).toBe('Copied the create command.');
        expect(await copy('features')).toBe('Copied the feature commands.');
        expect(await copy('config')).toBe('Copied the nutin.config.js changes.');
        expect(await copy('run')).toBe('Copied the run commands.');
      });
      expect(written[0]).toBe('npx @nutin/cli my-nutin-app -p npm');
      expect(written[1]).toBe('cd my-nutin-app\ngit add -A && git commit -m "Initial commit"\nnpx @nutin/cli add docker');
      expect(written[2]).toContain('tailwind: true,');
      expect(written[3].endsWith('npm run dev # watch mode, port 9090. --port to use another port.')).toBe(true);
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
