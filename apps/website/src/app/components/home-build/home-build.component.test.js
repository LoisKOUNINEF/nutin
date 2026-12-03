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

  it('shows the web app steps until the configurator reports a type', () => {
    const { component, code } = mount();
    try {
      expect(component.element.querySelectorAll('pre code').length).toBe(5);
      const [ts] = code('ts');
      expect(ts).toContain('// views/home/home.view.ts');
      expect(ts).toContain("from '../../components/hello-world/hello-world.component.js'");
      expect(ts).toContain('class HomeView extends View {');
      expect(code('html')[1]).toContain('<!-- views/home/home.view.html -->');
      expect(code('bash')[1]).toContain('npm run dev');
    } finally {
      component.destroy();
    }
  });

  it('follows the reported type: the entry component, its import path, how to run it', () => {
    const { component, code } = mount();
    try {
      AppEventBus.emit('home:project-type', 'extension');
      expect(code('ts')[0]).toContain('// components/app/app.component.ts');
      expect(code('ts')[0]).toContain("from '../hello-world/hello-world.component.js'");
      expect(code('ts')[0]).toContain('class AppComponent extends Component {');
      expect(code('html')[1]).toContain('<!-- components/app/app.component.html -->');
      expect(code('bash')[1]).toContain('npm run build');

      AppEventBus.emit('home:project-type', 'widget');
      expect(code('ts')[0]).toContain('// components/greet/greet.component.ts');
      expect(code('ts')[0]).toContain('class GreetComponent extends WidgetComponent<GreetConfig> {');
      expect(code('html')[1]).toContain('<!-- components/greet/greet.component.html -->');
      expect(code('bash')[1]).toContain('npm run dev');

      AppEventBus.emit('home:project-type', 'webapp');
      expect(code('ts')[0]).toContain('class HomeView extends View {');
    } finally {
      component.destroy();
    }
  });

  it('stops listening once destroyed', () => {
    const { component } = mount();
    component.destroy();
    expect(() => AppEventBus.emit('home:project-type', 'widget')).not.toThrow();
    expect(component.isDestroyed).toBe(true);
  });
});
