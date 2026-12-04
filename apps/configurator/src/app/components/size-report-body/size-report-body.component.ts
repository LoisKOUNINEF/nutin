import { Component, html, nutinFor, nutinIf } from '../../../core/index.js';
import { formatBytes } from '../../model/sizes.js';
import type { Sizes, SizesReport } from '../../model/sizes.js';

export interface SizeReportBodyConfig {
  status: 'idle' | 'loading' | 'ready' | 'failed';
  report?: SizesReport;
}

interface Row {
  label: string;
  sizes: Sizes;
  total?: boolean; // widget.js: its Brotli size is the headline
}

// widget.js, then its JS and CSS apart (when the build could tell them apart).
export function rowsOf(report: SizesReport): Row[] {
  const parts: Row[] = report.split ? [{ label: 'JS', sizes: report.js }, { label: 'CSS', sizes: report.css }] : [];
  return [{ label: 'widget.js', sizes: report.widgetJs, total: true }, ...parts];
}

const templateFn = (config: SizeReportBodyConfig) => html`__TEMPLATE_PLACEHOLDER__`;

export class SizeReportBodyComponent extends Component<HTMLElement, SizeReportBodyConfig> {
  constructor(mountTarget: HTMLElement, config: SizeReportBodyConfig) {
    super({ templateFn, mountTarget, config });
  }

  public show(config: SizeReportBodyConfig): void {
    this.config = config;
    this.render();
  }
}
