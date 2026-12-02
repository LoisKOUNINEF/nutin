import { Component, assetUrl, html } from '../../../core/index.js';
import { transferOf } from '../../model/sizes.js';
import type { SizesReport } from '../../model/sizes.js';
import { SizeReportBodyComponent } from '../size-report-body/size-report-body.component.js';

const templateFn = () => html`__TEMPLATE_PLACEHOLDER__`;

// "What this widget weighs": widget.js's sizes, as built (widget-sizes.json, next to widget.js) and as
// this page transferred it (Resource Timing). Loaded the first time the panel opens, so the report
// isn't part of the widget's load. The <details> stays put (its open state, the summary's focus):
// only the body re-renders.
export class SizeReportComponent extends Component {
  #body: SizeReportBodyComponent | undefined;
  #requested = false;

  constructor(mountTarget: HTMLElement) {
    super({ templateFn, mountTarget });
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
