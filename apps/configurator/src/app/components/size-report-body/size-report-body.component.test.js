import { SizeReportBodyComponent, rowsOf } from '#root/dist/src/app/components/size-report-body/size-report-body.component.js';

const REPORT = {
  widgetJs: { min: 46009, gzip: 14561, brotli: 13204 },
  split: true,
  js: { min: 41886, gzip: 13613, brotli: 12364 },
  css: { min: 4123, gzip: 948, brotli: 840 },
  assets: { files: 0, min: 0, gzip: 0, brotli: 0 },
};

function mount(config) {
  const target = document.createElement('div');
  document.body.appendChild(target);
  const body = new SizeReportBodyComponent(target, config);
  body.render();
  return { body, root: body.getElement(), cleanup: () => { body.destroy(); target.remove(); } };
}

describe('SizeReportBodyComponent', () => {
  it('rowsOf: widget.js, its JS and CSS when told apart, then the assets', () => {
    expect(rowsOf(REPORT).map((row) => row.label)).toEqual(['widget.js', 'JS', 'CSS', 'Assets (none)']);
    expect(rowsOf({ ...REPORT, split: false, assets: { files: 2, min: 10, gzip: 9, brotli: 8 } }).map((row) => row.label)).toEqual(['widget.js', 'Assets (2)']);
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

  it('ready: the table, this page\'s transfer, and the report\'s own size', () => {
    const { root, cleanup } = mount({ status: 'ready', report: REPORT, transfer: { kind: 'network', transferred: 13500, encoded: 13204, decoded: 46009 }, reportBytes: 214 });
    try {
      const cells = [...root.querySelectorAll('tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent));
      expect(cells[0]).toEqual(['widget.js', '46,009 B', '14,561 B', '13,204 B']);
      expect(cells[2]).toEqual(['CSS', '4,123 B', '948 B', '840 B']);
      expect(root.textContent).toContain('13,500 B transferred');
      expect(root.textContent).toContain('This report (214 B)');
    } finally {
      cleanup();
    }
  });
});
