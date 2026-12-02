import { scssTemplate } from './scss.template.js';

describe('scssTemplate', () => {
  it('renders an empty rule for the root class under the prefix', () => {
    expect(scssTemplate({ kebab: 'shop-cart' }, 'my-widget')).toBe('.my-widget__shop-cart {\n}\n');
  });
});
