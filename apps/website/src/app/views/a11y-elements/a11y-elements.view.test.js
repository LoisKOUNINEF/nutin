import { A11yElementsView } from '#root/dist/src/app/views/a11y-elements/a11y-elements.view.js';

function renderWith(params) {
  const view = new A11yElementsView();
  view.setRouteParams(params);
  view.render();
  return view;
}

describe('A11yElementsView', () => {
  let warnSpy;

  beforeAll(() => {
    setupJsdom();
  });

  // The index's SnippetComponents warn that PrismJS isn't loaded under jsdom.
  beforeEach(() => {
    warnSpy = spyOn(console, 'warn');
    warnSpy.andCallFake(() => {});
  });

  afterEach(() => {
    warnSpy.restore();
  });

  it('renders the index when no page route param is present', () => {
    const view = renderWith({});
    expect(view.element.querySelector('.a11y-index')).toBeTruthy();
    view.destroy();
  });

  it('renders the components demo for page "components"', () => {
    const view = renderWith({ page: 'components' });
    expect(view.element.querySelector('#a11y-demo-progress')).toBeTruthy();
    expect(view.element.querySelector('.a11y-index')).toBeFalsy();
    view.destroy();
  });

  it('renders the overlays demo for page "overlays"', () => {
    const view = renderWith({ page: 'overlays' });
    expect(document.getElementById('a11y-demo-modal')).toBeTruthy();
    expect(view.element.querySelector('.a11y-index')).toBeFalsy();
    view.destroy();
  });

  it('falls back to the index for an unknown page', () => {
    const view = renderWith({ page: 'bogus' });
    expect(view.element.querySelector('.a11y-index')).toBeTruthy();
    view.destroy();
  });
});
