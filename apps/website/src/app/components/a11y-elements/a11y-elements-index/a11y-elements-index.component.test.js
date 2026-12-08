import { A11yElementsIndexComponent } from '#root/dist/src/app/components/a11y-elements/a11y-elements-index/a11y-elements-index.component.js';
import { Navigation } from '#root/dist/src/core/index.js';

function mount() {
  const target = document.createElement('div');
  document.body.appendChild(target);
  const component = new A11yElementsIndexComponent(target);
  component.render();
  return component;
}

describe('A11yElementsIndexComponent', () => {
  beforeAll(() => {
    setupJsdom();
  });

  it('renders one link card per demo page, plus the docs', () => {
    const component = mount();
    const cards = Array.from(component.element.querySelectorAll('.home-extras .card.pillar-card.card-link'));
    expect(cards.map((card) => card.querySelector('.card-title a').getAttribute('href'))).toEqual([
      '/a11y-elements/demo/components',
      '/a11y-elements/demo/overlays',
      '/a11y-elements/docs',
    ]);
    expect(cards.every((card) => card.tagName === 'A11Y-CARD-LINK')).toBe(true);
    component.destroy();
  });

  it('routes each card to its page', () => {
    const navigateSpy = spyOn(Navigation, 'navigateTo').andCallFake(() => {});
    const component = mount();
    try {
      component.element.querySelectorAll('.card-link .card-title a').forEach((link) => link.click());
    } finally {
      navigateSpy.restore();
    }
    expect(navigateSpy.calls).toEqual([['/a11y-elements/demo/components'], ['/a11y-elements/demo/overlays'], ['/a11y-elements/docs']]);
    component.destroy();
  });
});
