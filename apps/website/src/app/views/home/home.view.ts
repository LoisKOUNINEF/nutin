import { Navigation, View, html } from '../../../core/index.js';
import { SnippetComponent } from '../../components/snippet/snippet.component.js';
import { HomeExtrasComponent } from '../../components/home-extras/home-extras.component.js';
import { HomeConfiguratorComponent } from '../../components/home-configurator/home-configurator.component.js';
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
      ...this.getSnippetsConfig(),
    ]
  }

  private getExtrasConfig(): Nutin.ComponentConfig {
    return {
      selector: 'home-extras',
      factory: (el) => new HomeExtrasComponent(el)
    }
  }

  private getSnippetsConfig(): Nutin.ComponentConfig[] {
    return [{
      selector: 'snippet-generate',
      factory: (el) => new SnippetComponent(el, {
        content: 'npm run generate component components/hello-world',
        type: 'bash',
      })
    },{
      selector: 'snippet-hello',
      factory: (el) => new SnippetComponent(el, {
        content: '<!-- components/hello-world/hello-world.component.html -->\n<div>Hello, world!</div>',
        type: 'html',
      })
    },{
      selector: 'snippet-register-ts',
      factory: (el) => new SnippetComponent(el, {
        content: `// views/home/home.view.ts
import { HelloWorldComponent } from '../../components/hello-world/hello-world.component.js';

class HomeView extends View {
  /* ... */

  registerChildren(): Nutin.ComponentConfig[] {
    return [
      {
        selector: 'hello',
        factory: (el) => new HelloWorldComponent(el),
      }
    ]
  }
}`,
        type: 'ts',
      })
    },{
      selector: 'snippet-register-html',
      factory: (el) => new SnippetComponent(el, {
        content: `<!-- views/home/home.view.html -->
<!-- ... -->
<div data-component="hello"></div>`,
        type: 'html',
      })
    },{
      selector: 'snippet-see',
      factory: (el) => new SnippetComponent(el, {
        content: 'npm run dev # http://localhost:9090 - watch mode. Pass --port to use another port.',
        type: 'bash',
      })
    }]
  }

  protected _navigateTo(name: string) {
    Navigation.navigateTo(`/${name}`);
  }
}
