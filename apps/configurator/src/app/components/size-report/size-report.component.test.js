import { SizeReportComponent } from '#root/dist/src/app/components/size-report/size-report.component.js';

const REPORT = {
  widgetJs: { min: 46009, gzip: 14561, brotli: 13204 }, split: false,
  js: { min: 46009, gzip: 14561, brotli: 13204 }, css: { min: 0, gzip: 0, brotli: 0 },
  assets: { files: 0, min: 0, gzip: 0, brotli: 0 },
};
const flush = () => new Promise((resolve) => setTimeout(resolve));

function mount() {
  const target = document.createElement('div');
  document.body.appendChild(target);
  const report = new SizeReportComponent(target, { docsUrl: 'https://docs.example', origin: 'https://widgets.example' });
  report.render();
  const root = report.getElement();
  // Setting open fires the toggle event (asynchronously), as in a browser.
  const open = async (value = true) => {
    root.querySelector('details').open = value;
    await flush();
  };
  return { root, open, cleanup: () => { report.destroy(); target.remove(); } };
}

// fetch and Resource Timing for one test.
async function withPage({ response, entries = [] }, run) {
  const calls = [];
  const savedFetch = globalThis.fetch;
  globalThis.fetch = async (url) => { calls.push(String(url)); return response(); };
  const entriesSpy = spyOn(performance, 'getEntriesByName').andCallFake(() => entries);
  try {
    await run(calls);
  } finally {
    globalThis.fetch = savedFetch;
    entriesSpy.restore();
  }
}

describe('SizeReportComponent', () => {
  it('loads the report only when opened, once, next to widget.js', async () => {
    const { root, open, cleanup } = mount();
    try {
      await withPage({
        response: () => new Response(JSON.stringify(REPORT), { status: 200 }),
        entries: [{ requestStart: 315.3, transferSize: 0, encodedBodySize: 13204, decodedBodySize: 46009 }],
      }, async (calls) => {
        expect(calls).toEqual([]);
        await open();
        expect(calls.length).toBe(1);
        expect(calls[0].endsWith('/widget-sizes.json')).toBe(true);
        expect(root.querySelector('tbody tr').textContent).toContain('46,009 B');
        expect(root.textContent).toContain('From the browser\'s cache');
        await open(false);
        await open();
        expect(calls.length).toBe(1);
      });
    } finally {
      cleanup();
    }
  });

  it('a missing report (a dev build) says so, and opening again retries', async () => {
    const { root, open, cleanup } = mount();
    try {
      await withPage({ response: () => new Response('not found', { status: 404 }) }, async (calls) => {
        await open();
        expect(root.textContent).toContain('Couldn\'t load the size report');
        await open(false);
        await open();
        expect(calls.length).toBe(2);
      });
    } finally {
      cleanup();
    }
  });

  it('without a Resource Timing entry, the transfer reads "not recorded"', async () => {
    const { root, open, cleanup } = mount();
    try {
      await withPage({ response: () => new Response(JSON.stringify(REPORT), { status: 200 }) }, async () => {
        await open();
        expect(root.textContent).toContain('Not recorded by this page.');
      });
    } finally {
      cleanup();
    }
  });

  it('says how the widget is built and integrated, with its origin and the docs link, before the size', () => {
    const { root, cleanup } = mount();
    try {
      expect(root.querySelector('summary').textContent).toBe('What is this widget?');
      const about = root.querySelector('.nutin-configurator__about');
      expect(about.textContent).toContain('This widget was built with Nutin');
      expect(about.textContent).toContain('https://widgets.example');
      expect(about.textContent).toContain('Trusted Types policy, nutin-configurator');
      expect(about.querySelector('a').getAttribute('href')).toBe('https://docs.example/docs/cli/create-a-widget');
      expect(about.querySelector('h3').textContent).toBe('Size');
      expect(about.querySelector('h3').compareDocumentPosition(about.querySelector('.nutin-configurator__sizes-body')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    } finally {
      cleanup();
    }
  });
});
