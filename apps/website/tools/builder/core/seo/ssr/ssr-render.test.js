import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const ssrDir = path.dirname(fileURLToPath(import.meta.url));

// A stand-in for the app bundle that reads DOM getters off their prototypes as it loads, as
// clobbering-proof sanitizers do (a11y-elements' sanitize.js). Its one route key carries what
// those getters saw, so the test can check them through getAppRoutePaths()' return value.
const FIXTURE_BUNDLE = `
const getter = (proto, name) => {
  const get = Object.getOwnPropertyDescriptor(proto, name).get;
  return (node) => get.call(node);
};
const elementChildren = getter(Element.prototype, 'children');
const fragmentChildren = getter(DocumentFragment.prototype, 'children');
const elementLocalName = getter(Element.prototype, 'localName');
const nodeChildNodes = getter(Node.prototype, 'childNodes');
const nodeType = getter(Node.prototype, 'nodeType');
const templateContent = getter(HTMLTemplateElement.prototype, 'content');

const holder = document.createElement('template');
holder.innerHTML = '<p>hi</p><b>!</b>';
const content = templateContent(holder);
const seen = [
  nodeChildNodes(content).length,
  fragmentChildren(content).length,
  elementChildren(document.body).length,
  elementLocalName(fragmentChildren(content)[0]),
  nodeType(nodeChildNodes(content)[0]),
].join(',');

export const appRoutes = { ['/' + seen]: {} };
`;

// A stand-in for the app bundle with one guarded route. Its guard redirects to a URL holding
// the (params, query) it was called with, so the test sees them in renderRoute()'s result.
// processRouteGuards() mirrors core's route-guard-manager.helper.ts.
const GUARDED_BUNDLE = `
export const appRoutes = {
  '/demo/:page?': { view: () => ({}), guards: [(params, query) => '/seen/' + JSON.stringify([params, query])] },
};
export const RouteGuardsManager = {
  async processRouteGuards(routeConfig, params = {}, query = {}) {
    const result = await routeConfig.guards[0](params, query);
    return result === true ? { allowed: true, viewConstructor: routeConfig.view } : { allowed: false, redirectTo: result };
  },
};
export const registerPipes = () => {};
export class Service { static async destroyAll() {} }
`;

// Runs in a child process: installGlobals() replaces window/document/fetch/navigator on
// globalThis, which would break the jsdom globals the rest of the suite shares.
function runNode(script) {
  return execFileSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: process.cwd(),
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

describe('getAppRoutePaths (SSR prerender with load-time prototype getter lookups)', () => {
  let tmpDir;
  let bundleUrl;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutin-ssr-render-'));
    const bundlePath = path.join(tmpDir, 'ssr-bundle.mjs');
    fs.writeFileSync(bundlePath, FIXTURE_BUNDLE);
    bundleUrl = pathToFileURL(bundlePath).href;
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('imports the bundle, and the prototype getters see the real nodes', () => {
    const renderUrl = pathToFileURL(path.join(ssrDir, 'ssr-render.js')).href;
    const output = runNode(`
      const { getAppRoutePaths } = await import(${JSON.stringify(renderUrl)});
      const paths = await getAppRoutePaths(${JSON.stringify(bundleUrl)}, 'en', 'http://localhost/');
      console.log(JSON.stringify(paths));
    `);

    expect(JSON.parse(output.trim().split('\n').pop())).toEqual(['/2,2,0,p,1']);
  });

  it('the bundle crashes on a bare linkedom window (the fixture reproduces the bug)', () => {
    let error;
    try {
      runNode(`
        import { parseHTML } from 'linkedom';
        const { window } = parseHTML('<!doctype html><html><body></body></html>');
        for (const key of ['window', 'document', 'Node', 'Element', 'DocumentFragment', 'HTMLTemplateElement']) {
          globalThis[key] = key === 'window' ? window : window[key];
        }
        await import(${JSON.stringify(bundleUrl)});
      `);
    } catch (err) {
      error = err;
    }

    expect(error).toBeDefined();
    expect(error.stderr).toContain("Cannot read properties of undefined (reading 'get')");
  });
});

describe('renderRoute (SSR prerender route guards)', () => {
  let tmpDir;
  let bundleUrl;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutin-ssr-guards-'));
    const bundlePath = path.join(tmpDir, 'ssr-bundle.mjs');
    fs.writeFileSync(bundlePath, GUARDED_BUNDLE);
    bundleUrl = pathToFileURL(bundlePath).href;
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  // Regression: the page URL used to be passed as the params, and mockParams as the query.
  it('calls the guards with mockParams as the params and an empty query', () => {
    const renderUrl = pathToFileURL(path.join(ssrDir, 'ssr-render.js')).href;
    const output = runNode(`
      const { renderRoute } = await import(${JSON.stringify(renderUrl)});
      const result = await renderRoute({
        bundleUrl: ${JSON.stringify(bundleUrl)},
        appRoutesKey: '/demo/:page?',
        mockParams: { page: 'elements' },
        lang: 'en',
        pageUrl: 'http://localhost/demo/elements',
        i18nEnabled: false,
      });
      console.log(JSON.stringify(result));
    `);

    expect(JSON.parse(output.trim().split('\n').pop())).toEqual({
      blocked: true,
      redirectTo: '/seen/[{"page":"elements"},{}]',
    });
  });
});

// A stand-in for the app bundle whose one route renders a data-bind-style <textarea> (its value
// set on the DOM, as data-binding.helper does) holding a closing tag.
const TEXTAREA_BUNDLE = `
export const appRoutes = {
  '/form': {
    view: () => ({
      render() {
        const el = document.createElement('section');
        const textarea = document.createElement('textarea');
        textarea.value = '</textarea><img src=x onerror=alert(1)>';
        el.append(textarea);
        document.getElementById('app').append(el);
        return el;
      },
    }),
  },
};
export const RouteGuardsManager = {
  async processRouteGuards(routeConfig) {
    return { allowed: true, viewConstructor: routeConfig.view };
  },
};
export const SecurityHelper = { stripBindingsFrom() {} };
export const registerPipes = () => {};
export class Service { static async destroyAll() {} }
// Website: renderRoute() also prerenders the navbar and footer globals.
export class NavbarComponent {
  render() { return document.createElement('nav'); }
}
export class FooterComponent {
  render() {
    const el = document.createElement('footer');
    el.setAttribute('title', '</noscript><img src=x onerror=alert(1)>');
    return el;
  }
}
`;

const renderModuleUrl = () => pathToFileURL(path.join(ssrDir, 'ssr-render.js')).href;

describe('escapeForReparse (SSR output parsed again by the browser)', () => {
  it('escapes closing tags in attribute values and in <title>/<textarea> text', () => {
    const output = runNode(`
      import { parseHTML } from 'linkedom';
      const { escapeForReparse } = await import(${JSON.stringify(renderModuleUrl())});
      const { document } = parseHTML('<!doctype html><html><body><div id="root" data-x="</noscript><img src=x onerror=alert(1)>">' +
        '<noscript><p title="</noscript><img src=x onerror=alert(1)>"></p></noscript>' +
        '<p><title>&lt;/title&gt;&lt;img src=x onerror=alert(1)&gt;</title></p>' +
        '<textarea id="ta"></textarea>' +
        '<template><b title="</style><img src=x onerror=alert(1)>"></b></template>' +
        '</div></body></html>');
      document.getElementById('ta').value = '</textarea><img src=x onerror=alert(1)>';
      const root = document.getElementById('root');
      escapeForReparse(root);
      console.log(JSON.stringify(root.outerHTML));
    `);
    const html = JSON.parse(output.trim().split('\n').pop());

    expect(html).not.toContain('<img');
    expect(html).toContain('data-x="&lt;/noscript&gt;&lt;img src=x onerror=alert(1)&gt;"');
    expect(html).toContain('title="&lt;/noscript&gt;&lt;img src=x onerror=alert(1)&gt;"');
    expect(html).toContain('<title>&lt;/title>&lt;img src=x onerror=alert(1)></title>');
    expect(html).toContain('<textarea id="ta">&lt;/textarea>&lt;img src=x onerror=alert(1)></textarea>');
    expect(html).toContain('<template><b title="&lt;/style&gt;&lt;img src=x onerror=alert(1)&gt;"></b></template>');
  });

  it('leaves SVG <title> text, parsed <textarea> entities and plain values as they are', () => {
    const output = runNode(`
      import { parseHTML } from 'linkedom';
      const { escapeForReparse } = await import(${JSON.stringify(renderModuleUrl())});
      const { document } = parseHTML('<!doctype html><html><body><div id="root" title="a &amp; b">' +
        '<svg><title>&lt;/title&gt;</title></svg><textarea>&lt;b&gt;</textarea>' +
        '</div></body></html>');
      const root = document.getElementById('root');
      const before = root.outerHTML;
      escapeForReparse(root);
      console.log(JSON.stringify([before, root.outerHTML]));
    `);
    const [before, after] = JSON.parse(output.trim().split('\n').pop());

    expect(after).toBe(before);
    expect(after).toContain('<svg><title>&lt;/title&gt;</title></svg><textarea>&lt;b&gt;</textarea>');
  });
});

describe('renderRoute (SSR prerender output parsed again by the browser)', () => {
  let tmpDir;
  let bundleUrl;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutin-ssr-escape-'));
    const bundlePath = path.join(tmpDir, 'ssr-bundle.mjs');
    fs.writeFileSync(bundlePath, TEXTAREA_BUNDLE);
    bundleUrl = pathToFileURL(bundlePath).href;
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('prerenders a textarea value holding </textarea> as text, and escapes the navbar and footer too', () => {
    const output = runNode(`
      const { renderRoute } = await import(${JSON.stringify(renderModuleUrl())});
      const result = await renderRoute({
        bundleUrl: ${JSON.stringify(bundleUrl)},
        appRoutesKey: '/form',
        lang: 'en',
        pageUrl: 'http://localhost/form',
        i18nEnabled: false,
      });
      console.log(JSON.stringify(result));
    `);

    expect(JSON.parse(output.trim().split('\n').pop())).toEqual({
      html: '<section><textarea>&lt;/textarea>&lt;img src=x onerror=alert(1)></textarea></section>',
      navbar: '<nav id="navbar"></nav>',
      footer: '<footer id="footer" title="&lt;/noscript&gt;&lt;img src=x onerror=alert(1)&gt;"></footer>',
    });
  });
});
