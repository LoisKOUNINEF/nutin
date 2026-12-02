import { CONFIGURATOR_URL, loadConfigurator } from '#root/dist/src/app/helpers/configurator/load-configurator.helper.js';

const scripts = () => [...document.head.querySelectorAll('script')].filter((script) => script.src === CONFIGURATOR_URL);

describe('loadConfigurator', () => {
  beforeAll(() => {
    setupJsdom();
  });

  afterEach(() => {
    scripts().forEach((script) => script.remove());
  });

  it('a dev build loads the configurator\'s dev server', () => {
    expect(CONFIGURATOR_URL).toBe('http://127.0.0.1:9093/widget.js');
  });

  it('adds one classic script while loading; a failure removes it and lets the next call retry', async () => {
    const first = loadConfigurator();
    expect(loadConfigurator()).toBe(first);
    expect(scripts().length).toBe(1);
    expect(scripts()[0].type).toBe('');
    scripts()[0].dispatchEvent(new Event('error'));
    let message = '';
    await first.catch((error) => { message = error.message; });
    expect(message).toContain(CONFIGURATOR_URL);
    expect(scripts().length).toBe(0);

    const second = loadConfigurator();
    expect(second).not.toBe(first);
    scripts()[0].dispatchEvent(new Event('load'));
    await second;
    expect(scripts().length).toBe(1);
  });

  it('an element already defined: nothing to load', async () => {
    customElements.define('nutin-configurator', class extends HTMLElement {});
    const count = scripts().length;
    await loadConfigurator();
    expect(scripts().length).toBe(count);
  });
});
