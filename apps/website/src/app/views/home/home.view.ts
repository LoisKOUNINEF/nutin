import { Navigation, View, html } from '../../../core/index.js';
import { HomeExtrasComponent } from '../../components/home-extras/home-extras.component.js';
import { HomeConfiguratorComponent } from '../../components/home-configurator/home-configurator.component.js';
import { HomeBuildComponent } from '../../components/home-build/home-build.component.js';
import { loadA11yCardLink, loadA11ySpinner } from '../../helpers/a11y-elements/load-a11y-elements.helper.js';

const template = html`__TEMPLATE_PLACEHOLDER__`;

export class HomeView extends View {
  constructor() {
    super({template, viewName: 'home'});
  }

  // Client-only (never during SSR): the extras cards are <a11y-card-link>, and the configurator's
  // loading state is an <a11y-spinner> (defined before any click; widget.js itself loads on click).
  public override onEnter(): void {
    void loadA11yCardLink();
    void loadA11ySpinner();
  }

  public override registerChildren(): Nutin.ComponentConfig[] {
    return [
      this.getExtrasConfig(),
      { selector: 'home-configurator', factory: (el) => new HomeConfiguratorComponent(el) },
      { selector: 'home-build', factory: (el) => new HomeBuildComponent(el) },
    ]
  }

  private getExtrasConfig(): Nutin.ComponentConfig {
    return {
      selector: 'home-extras',
      factory: (el) => new HomeExtrasComponent(el)
    }
  }

  protected _navigateTo(name: string) {
    Navigation.navigateTo(`/${name}`);
  }
}
