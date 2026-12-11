import { HomeBuildComponent } from '#root/dist/src/app/components/home-build/home-build.component.js';
import { PrismHighlighter } from '#root/dist/src/app/helpers/prism/prism-highlighter.js';
import { AppEventBus } from '#root/dist/src/core/index.js';

function mount() {
  const target = document.createElement('div');
  document.body.appendChild(target);
  const component = new HomeBuildComponent(target);
  component.render();
  const code = (language) => [...component.element.querySelectorAll(`code.language-${language}`)].map((each) => each.textContent);
  return { component, code };
}

// A 'home:project' payload: the defaults, with the given changes.
const project = (changes = {}) => ({ type: 'webapp', lang: 'ts', packageManager: 'npm', ...changes });

describe('HomeBuildComponent', () => {
  let applySpy;

  beforeAll(() => {
    setupJsdom();
  });

  beforeEach(() => {
    applySpy = spyOn(PrismHighlighter, 'apply').andCallFake(() => {});
  });

  afterEach(() => {
    applySpy.restore();
    document.body.innerHTML = '';
  });

  it('shows the default project\'s steps (web app, TypeScript, npm) until the configurator reports one', () => {
    const { component, code } = mount();
    try {
      expect(component.element.querySelectorAll('pre code').length).toBe(5);
      const [ts] = code('ts');
      expect(ts).toContain('// views/home/home.view.ts');
      expect(ts).toContain("from '../../components/hello-world/hello-world.component.js'");
      expect(ts).toContain('class HomeView extends View {');
      expect(code('html')[1]).toContain('<!-- views/home/home.view.html -->');
      expect(code('bash')[1]).toContain('npm run dev');
      expect(code('bash')[1]).toContain('Pass -- --port');
    } finally {
      component.destroy();
    }
  });

  it('follows the reported type: the entry component, its import path, how to run it', () => {
    const { component, code } = mount();
    try {
      AppEventBus.emit('home:project', project({ type: 'extension' }));
      expect(code('ts')[0]).toContain('// components/app/app.component.ts');
      expect(code('ts')[0]).toContain("from '../hello-world/hello-world.component.js'");
      expect(code('ts')[0]).toContain('class AppComponent extends Component {');
      expect(code('html')[1]).toContain('<!-- components/app/app.component.html -->');
      expect(code('bash')[1]).toContain('npm run build');

      AppEventBus.emit('home:project', project({ type: 'widget' }));
      expect(code('ts')[0]).toContain('// components/greet/greet.component.ts');
      expect(code('ts')[0]).toContain('class GreetComponent extends WidgetComponent<GreetConfig> {');
      expect(code('html')[1]).toContain('<!-- components/greet/greet.component.html -->');
      expect(code('bash')[1]).toContain('npm run dev');

      AppEventBus.emit('home:project', project());
      expect(code('ts')[0]).toContain('class HomeView extends View {');
    } finally {
      component.destroy();
    }
  });

  it('follows the reported language: JavaScript files, without types', () => {
    const { component, code } = mount();
    try {
      AppEventBus.emit('home:project', project({ type: 'widget', lang: 'js' }));
      expect(code('ts')).toEqual([]);
      const [js] = code('js');
      expect(js).toContain('// components/greet/greet.component.js');
      expect(js).toContain('class GreetComponent extends WidgetComponent {');
      expect(js).toContain('  registerChildren() {');
      expect(js).not.toContain('Nutin.ComponentConfig');

      AppEventBus.emit('home:project', project({ type: 'webapp', lang: 'js' }));
      expect(code('js')[0]).toContain('// views/home/home.view.js');
      expect(code('js')[0]).toContain('class HomeView extends View {');
    } finally {
      component.destroy();
    }
  });

  it('follows the reported package manager in its commands', () => {
    const { component, code } = mount();
    try {
      AppEventBus.emit('home:project', project({ packageManager: 'pnpm' }));
      expect(code('bash')[0].trim()).toBe('pnpm run generate component components/hello-world');
      expect(code('bash')[1]).toContain('pnpm run dev');
      expect(code('bash')[1]).toContain('Pass --port');
      expect(code('bash')[1]).not.toContain('-- --port');

      AppEventBus.emit('home:project', project({ type: 'extension', packageManager: 'bun' }));
      expect(code('bash')[0].trim()).toBe('bun run generate component components/hello-world');
      expect(code('bash')[1]).toContain('bun run build');
    } finally {
      component.destroy();
    }
  });

  it('re-renders only the snippets a new project changes', () => {
    const { component } = mount();
    const codes = () => [...component.element.querySelectorAll('pre code')];
    try {
      const [generate, hello, register, registerHtml, see] = codes();
      AppEventBus.emit('home:project', project({ packageManager: 'yarn' }));
      const after = codes();
      expect(after[1]).toBe(hello);
      expect(after[2]).toBe(register);
      expect(after[3]).toBe(registerHtml);
      expect(after[0]).not.toBe(generate);
      expect(after[4]).not.toBe(see);

      AppEventBus.emit('home:project', project({ packageManager: 'yarn', lang: 'js' }));
      const js = codes();
      expect(js[0]).toBe(after[0]);
      expect(js[2]).not.toBe(register);
      expect(js[3]).toBe(registerHtml);
      expect(js[4]).toBe(after[4]);
    } finally {
      component.destroy();
    }
  });

  it('ignores the same project again', () => {
    const { component } = mount();
    try {
      const renderSpy = spyOn(component, 'render');
      try {
        AppEventBus.emit('home:project', project());
        expect(renderSpy.callCount).toBe(0);
      } finally {
        renderSpy.restore();
      }
    } finally {
      component.destroy();
    }
  });

  it('stops listening once destroyed', () => {
    const { component } = mount();
    component.destroy();
    expect(() => AppEventBus.emit('home:project', project({ type: 'widget' }))).not.toThrow();
    expect(component.isDestroyed).toBe(true);
  });
});
