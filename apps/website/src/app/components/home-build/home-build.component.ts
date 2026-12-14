import { Component, html } from '../../../core/index.js';
import { SnippetComponent } from '../snippet/snippet.component.js';

const templateFn = () => html`__TEMPLATE_PLACEHOLDER__`;

export type HomeProject = Nutin.AppEventMap['home:project'];
type HomeProjectType = HomeProject['type'];
type Lang = HomeProject['lang'];
type PackageManager = HomeProject['packageManager'];

// What "Start building" shows until the configurator reports a project, and in SSR: the default commands' project.
export const DEFAULT_PROJECT: HomeProject = { type: 'webapp', lang: 'ts', packageManager: 'npm' };

// npm passes a script its arguments only after `--`.
const argsSeparator = (packageManager: PackageManager) => (packageManager === 'npm' ? ' --' : '');

// Where each project type registers its first component: the files, the class line (typed or not),
// the import's path from there, and how to see it running (an extension has no dev server).
const ENTRIES: Record<HomeProjectType, { path: string; classLine: Record<Lang, string>; importFrom: string; run: (packageManager: PackageManager) => string }> = {
  webapp: {
    path: 'views/home/home.view',
    classLine: { ts: 'class HomeView extends View {', js: 'class HomeView extends View {' },
    importFrom: '../../components/hello-world/hello-world.component.js',
    run: (packageManager) => `${packageManager} run dev # http://localhost:9090 - watch mode. Pass${argsSeparator(packageManager)} --port to use another port.`,
  },
  extension: {
    path: 'components/app/app.component',
    classLine: { ts: 'class AppComponent extends Component {', js: 'class AppComponent extends Component {' },
    importFrom: '../hello-world/hello-world.component.js',
    run: (packageManager) => `${packageManager} run build # then reload the extension (no watch mode)`,
  },
  widget: {
    path: 'components/greet/greet.component',
    classLine: { ts: 'class GreetComponent extends WidgetComponent<GreetConfig> {', js: 'class GreetComponent extends WidgetComponent {' },
    importFrom: '../hello-world/hello-world.component.js',
    run: (packageManager) => `${packageManager} run dev # http://localhost:9090 - watch mode. Pass${argsSeparator(packageManager)} --port to use another port.`,
  },
};

// The home page's "Start building" steps, for the project the configurator reports ('home:project', from
// HomeConfiguratorComponent): DEFAULT_PROJECT until then, and in SSR. Each snippet is kept by its content,
// so a new project re-renders only the snippets it changes (the others keep their element and highlighting).
export class HomeBuildComponent extends Component {
  #project: HomeProject = DEFAULT_PROJECT;

  constructor(mountTarget: HTMLElement) {
    super({ templateFn, mountTarget });
    this.listen('home:project', (project) => {
      const current = this.#project;
      if (project.type === current.type && project.lang === current.lang && project.packageManager === current.packageManager) return;
      this.#project = { type: project.type, lang: project.lang, packageManager: project.packageManager };
      this.render();
    });
  }

  public override registerChildren(): Nutin.ComponentConfig[] {
    const { type, lang, packageManager } = this.#project;
    const entry = ENTRIES[type];
    const typed = lang === 'ts';
    const snippets = [{
      selector: 'snippet-generate',
      content: `${packageManager} run generate component components/hello-world`,
      type: 'bash',
    }, {
      selector: 'snippet-hello',
      content: '<!-- components/hello-world/hello-world.component.html -->\n<div>Hello, world!</div>',
      type: 'html',
    }, {
      selector: 'snippet-register-ts',
      content: `// ${entry.path}.${lang}
import { HelloWorldComponent } from '${entry.importFrom}';

${entry.classLine[lang]}
  /* ... */

  registerChildren()${typed ? ': Nutin.ComponentConfig[]' : ''} {
    return [
      {
        // matched against data-component="hello-world" in ${entry.path}.html
        selector: 'hello-world',
        factory: (el) => new HelloWorldComponent(el),
      }
    ]
  }
}`,
      type: lang,
    }, {
      selector: 'snippet-register-html',
      content: `<!-- ${entry.path}.html -->
<!-- ... -->
<div data-component="hello-world"></div>`,
      type: 'html',
    }, {
      selector: 'snippet-see',
      content: entry.run(packageManager),
      type: 'bash',
    }];
    return snippets.map(({ selector, content, type: language }) => ({
      selector,
      keep: content,
      factory: (el) => new SnippetComponent(el, { content, type: language }),
    }));
  }
}
