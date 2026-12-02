import { Component, assetUrl, html } from '../../../core/index.js';
import { transferOf } from '../../model/sizes.js';
import type { SizesReport } from '../../model/sizes.js';
import { TYPE_LABELS } from '../../model/labels.js';
import { SizeReportBodyComponent } from '../size-report-body/size-report-body.component.js';

export interface SizeReportConfig {
  docsUrl: string;
  // Where widget.js came from: its own origin, on a host page.
  origin: string;
}

const templateFn = (config: SizeReportConfig) => html`__TEMPLATE_PLACEHOLDER__`;

// "What is this widget?": how it's built and integrated into the page, then widget.js's sizes, as built (widget-sizes.json, next to widget.js) and as
// this page transferred it (Resource Timing). Loaded the first time the panel opens, so the report
// isn't part of the widget's load. The <details> stays put (its open state, the summary's focus):
// only the body re-renders.
export class SizeReportComponent extends Component<HTMLElement, SizeReportConfig> {
  #body: SizeReportBodyComponent | undefined;
  #requested = false;

  constructor(mountTarget: HTMLElement, config: SizeReportConfig) {
    super({ templateFn, mountTarget, config });
  }

  public override registerChildren(): Nutin.ComponentConfig[] {
    return [{
      selector: 'body',
      factory: (element) => (this.#body = new SizeReportBodyComponent(element, { status: 'idle' })),
    }];
  }

  protected async _onToggle(): Promise<void> {
    const details = this.element.querySelector('details')!;
    if (!details.open || this.#requested) return;
    this.#requested = true;
    this.#body!.show({ status: 'loading' });
    try {
      const response = await fetch(assetUrl('widget-sizes.json'));
      if (!response.ok) throw new Error(`widget-sizes.json: HTTP ${response.status}`);
      const text = await response.text();
      const report = JSON.parse(text) as SizesReport;
      const entry = performance.getEntriesByName(assetUrl('widget.js'), 'resource')[0] as PerformanceResourceTiming | undefined;
      this.#body!.show({ status: 'ready', report, transfer: transferOf(entry), reportBytes: new TextEncoder().encode(text).length });
    } catch {
      // Opening the panel again retries.
      this.#requested = false;
      this.#body!.show({ status: 'failed' });
    }
  }
}
