import { SizeReportBodyComponent, rowsOf } from '#root/dist/src/app/components/size-report-body/size-report-body.component.js';

const REPORT = {
  widgetJs: { min: 46009, gzip: 14561, brotli: 13204 },
  split: true,
  js: { min: 41886, gzip: 13613, brotli: 12364 },
  css: { min: 4123, gzip: 948, brotli: 840 },
};

function mount(config) {
  const target = document.createElement('div');
  document.body.appendChild(target);
  const body = new SizeReportBodyComponent(target, config);
  body.render();
  return { body, root: body.getElement(), cleanup: () => { body.destroy(); target.remove(); } };
}

describe('SizeReportBodyComponent', () => {
  it('rowsOf: widget.js, then its JS and CSS when told apart', () => {
    expect(rowsOf(REPORT).map((row) => row.label)).toEqual(['widget.js', 'JS', 'CSS']);
    expect(rowsOf({ ...REPORT, split: false }).map((row) => row.label)).toEqual(['widget.js']);
  });

  it('idle shows nothing; loading and failed say so', () => {
    const { body, root, cleanup } = mount({ status: 'idle' });
    try {
      expect(root.textContent.trim()).toBe('');
      body.show({ status: 'loading' });
      expect(root.textContent).toContain('Loading the size report');
      body.show({ status: 'failed' });
      expect(root.textContent).toContain('Couldn\'t load the size report');
    } finally {
      cleanup();
    }
  });

  it('ready: the table (Brotli first, widget.js\'s in bold) and this page\'s transfer', () => {
    const { root, cleanup } = mount({ status: 'ready', report: REPORT, transfer: { kind: 'network', transferred: 13500, encoded: 13204, decoded: 46009 } });
    try {
      const cells = [...root.querySelectorAll('tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent));
      expect([...root.querySelectorAll('thead th')].map((cell) => cell.textContent)).toEqual(['Brotli', 'gzip', 'Minified']);
      expect(cells[0]).toEqual(['widget.js', '13,204 B', '14,561 B', '46,009 B']);
      expect(cells[2]).toEqual(['CSS', '840 B', '948 B', '4,123 B']);
      expect([...root.querySelectorAll('.nutin-configurator__brotli')].map((cell) => cell.textContent)).toEqual(['13,204 B']);
      expect(root.textContent).toContain('13,500 B transferred');
    } finally {
      cleanup();
    }
  });
});
