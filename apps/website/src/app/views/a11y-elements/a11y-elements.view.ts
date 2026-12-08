import { View, html } from '../../../core/index.js';
import { A11yDemoComponentsComponent } from '../../components/a11y-elements/a11y-demo-components/a11y-demo-components.component.js';
import { A11yDemoOverlaysComponent } from '../../components/a11y-elements/a11y-demo-overlays/a11y-demo-overlays.component.js';
import { A11yElementsIndexComponent } from '../../components/a11y-elements/a11y-elements-index/a11y-elements-index.component.js';
import { loadA11yElements } from '../../helpers/a11y-elements/load-a11y-elements.helper.js';

const template = html`__TEMPLATE_PLACEHOLDER__`;

type A11yPage = 'index' | 'components' | 'overlays';

export class A11yElementsView extends View {
  constructor() {
    super({ template, viewName: 'A11y Elements' });
  }

  private get page(): A11yPage {
    const page = this.getRouteParam('page');
    return page === 'components' || page === 'overlays' ? page : 'index';
  }

  // Never invoked during SSR, so the elements are only defined client-side.
  // /a11y-elements/demo without a known page never gets here: its route guard
  // redirects it to the index (routes.ts).
  public override onEnter(): void {
    void loadA11yElements();
  }

  public override registerChildren(): Nutin.ComponentConfig[] {
    return [{
      selector: 'a11y-elements-page',
      factory: (el) => {
        switch (this.page) {
          case 'components': return new A11yDemoComponentsComponent(el);
          case 'overlays': return new A11yDemoOverlaysComponent(el);
          default: return new A11yElementsIndexComponent(el);
        }
      },
    }];
  }
}
