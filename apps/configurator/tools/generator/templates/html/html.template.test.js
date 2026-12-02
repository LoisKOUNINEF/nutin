import { htmlTemplate } from './html.template.js';

describe('htmlTemplate', () => {
  it('renders a placeholder div with a root class under the prefix', () => {
    expect(htmlTemplate({ pascal: 'ShopCart', kebab: 'shop-cart' }, 'my-widget')).toBe('<div class="my-widget__shop-cart">ShopCart works !</div>\n');
  });
});
