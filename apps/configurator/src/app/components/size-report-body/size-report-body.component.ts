import { Component, html, nutinFor, nutinIf } from '../../../core/index.js';
import { bytes, transferText } from '../../model/sizes.js';
import type { Sizes, SizesReport, Transfer } from '../../model/sizes.js';

export interface SizeReportBodyConfig {
  status: 'idle' | 'loading' | 'ready' | 'failed';
  report?: SizesReport;
  transfer?: Transfer;
  reportBytes?: number;
}

interface Row {
  label: string;
  sizes: Sizes;
  total?: boolean;
}

// widget.js, then its JS and CSS apart (when the build could tell them apart), then the assets.
export function rowsOf(report: SizesReport): Row[] {
  const parts: Row[] = report.split ? [{ label: 'JS', sizes: report.js }, { label: 'CSS', sizes: report.css }] : [];
  const assets: Row = { label: report.assets.files ? `Assets (${report.assets.files})` : 'Assets (none)', sizes: report.assets };
  return [{ label: 'widget.js', sizes: report.widgetJs, total: true }, ...parts, assets];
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
