import { Component, html } from '../../../core/index.js';
import { SnippetComponent } from '../snippet/snippet.component.js';

const templateFn = () => html`__TEMPLATE_PLACEHOLDER__`;

export type HomeProjectType = Nutin.AppEventMap['home:project-type'];

// Where each project type registers its first component: the files, the class line, the import's
// path from there, and how to see it running (an extension has no dev server).
const ENTRIES: Record<HomeProjectType, { path: string; classLine: string; importFrom: string; run: string }> = {
  webapp: {
    path: 'views/home/home.view',
    classLine: 'class HomeView extends View {',
    importFrom: '../../components/hello-world/hello-world.component.js',
    run: 'npm run dev # http://localhost:9090 - watch mode. Pass --port to use another port.',
  },
  extension: {
    path: 'components/app/app.component',
    classLine: 'class AppComponent extends Component {',
    importFrom: '../hello-world/hello-world.component.js',
    run: 'npm run build # then reload the extension (no watch mode)',
  },
  widget: {
    path: 'components/greet/greet.component',
    classLine: 'class GreetComponent extends WidgetComponent<GreetConfig> {',
    importFrom: '../hello-world/hello-world.component.js',
    run: 'npm run dev # http://localhost:9090 - watch mode. Pass --port to use another port.',
  },
};

// The home page's "Start building" steps, for the project type the configurator reports
// ('home:project-type', from HomeConfiguratorComponent): webapp until then, and in SSR.
export class HomeBuildComponent extends Component {
  #type: HomeProjectType = 'webapp';

  constructor(mountTarget: HTMLElement) {
    super({ templateFn, mountTarget });
    this.listen('home:project-type', (type) => {
      if (type === this.#type) return;
      this.#type = type;
      this.render();
    });
  }

  public override registerChildren(): Nutin.ComponentConfig[] {
    const entry = ENTRIES[this.#type];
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
        content: `// ${entry.path}.ts
import { HelloWorldComponent } from '${entry.importFrom}';

${entry.classLine}
  /* ... */

  registerChildren(): Nutin.ComponentConfig[] {
    return [
      {
        // matched against data-component="hello-world" in ${entry.path}.html
        selector: 'hello-world',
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
        content: `<!-- ${entry.path}.html -->
<!-- ... -->
<div data-component="hello-world"></div>`,
        type: 'html',
      })
    },{
      selector: 'snippet-see',
      factory: (el) => new SnippetComponent(el, {
        content: entry.run,
        type: 'bash',
      })
    }];
  }
}
