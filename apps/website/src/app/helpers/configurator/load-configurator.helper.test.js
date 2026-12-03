import { CONFIGURATOR_URL, loadConfigurator } from '#root/dist/src/app/helpers/configurator/load-configurator.helper.js';

const scripts = () => [...document.head.querySelectorAll('script')].filter((script) => script.src === CONFIGURATOR_URL);

// Starts a load and fails it: the script is removed and the next call tries again.
async function failedLoad() {
  const promise = loadConfigurator();
  expect(scripts().length).toBe(1);
  scripts()[0].dispatchEvent(new Event('error'));
  await promise.catch(() => {});
}

// Trusted Types: the define (globalThis.__NUTIN_TRUSTED_TYPES__) is set in builds with nutin.config.js
// "trustedTypes"; tests set it on globalThis. The policy is created once, on the first load with it.
const policies = [];
const created = [];
let rules;
function fakeTrustedTypes() {
  globalThis.trustedTypes = {
    createPolicy: (name, policyRules) => {
      policies.push(name);
      rules = policyRules;
      return { createScriptURL: (url) => { created.push(url); return policyRules.createScriptURL(url); } };
    },
  };
}

// One describe, in this order: the policy is kept once created, a successful load is kept (later
// calls return it), and a custom element can't be undefined.
describe('loadConfigurator', () => {
  beforeAll(() => {
    setupJsdom();
  });

  afterEach(() => {
    scripts().forEach((script) => script.remove());
    delete globalThis.trustedTypes;
    delete globalThis.__NUTIN_TRUSTED_TYPES__;
  });

  it('a dev build loads the configurator\'s dev server', () => {
    expect(CONFIGURATOR_URL).toBe('http://127.0.0.1:9093/widget.js');
  });

  it('asks for no Trusted Types policy without the define', async () => {
    fakeTrustedTypes();
    await failedLoad();
    expect(policies).toEqual([]);
  });

  it('sets the plain URL with the define, in a browser without Trusted Types', async () => {
    globalThis.__NUTIN_TRUSTED_TYPES__ = 'nutin';
    await failedLoad();
  });

  it('with Trusted Types, creates nutin-configurator-loader once and sets the URL it makes', async () => {
    globalThis.__NUTIN_TRUSTED_TYPES__ = 'nutin';
    fakeTrustedTypes();
    await failedLoad();
    await failedLoad();
    expect(policies).toEqual(['nutin-configurator-loader']);
    expect(created).toEqual([CONFIGURATOR_URL, CONFIGURATOR_URL]);
  });

  it('the nutin-configurator-loader policy refuses any other URL', () => {
    expect(rules.createScriptURL(CONFIGURATOR_URL)).toBe(CONFIGURATOR_URL);
    let error;
    try {
      rules.createScriptURL('https://example.com/widget.js');
    } catch (e) {
      error = e;
    }
    expect(error instanceof TypeError).toBe(true);
    expect(error.message).toContain('https://example.com/widget.js');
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
