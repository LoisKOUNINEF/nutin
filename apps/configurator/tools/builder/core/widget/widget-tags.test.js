import { parseWidgetTags, widgetTagProblems } from './widget-tags.js';

describe('widget-tags', () => {
  it('parseWidgetTags reads the quoted keys of the defineWidgets() map', () => {
    const source = `import { defineWidgets } from '../core/index.js';
// 'commented-out': Nope,
export const widgets = defineWidgets({
  'shop-cart': { component: CartComponent, attributes: { currency: 'string' } },
  "shop-badge": BadgeComponent,
});`;
    expect(parseWidgetTags(source)).toEqual(['shop-cart', 'shop-badge']);
    expect(parseWidgetTags('export const widgets = {};')).toEqual([]);
  });

  it('parseWidgetTags skips the keys nested in the values', () => {
    const source = `export const widgets = defineWidgets({
  'shop-cart': {
    component: CartComponent,
    attributes: {
      'accountId': 'string',
      "currency": 'string',
    },
  },
});`;
    expect(parseWidgetTags(source)).toEqual(['shop-cart']);
  });

  it('parseWidgetTags ignores defineWidgets( in a comment or a string', () => {
    const source = `// Labels for defineWidgets(...) elements:
const labels = {
  'en-us': 'Cart',
};
const note = 'defineWidgets({ "fake-tag": X })';
export const widgets = defineWidgets({ 'shop-cart': CartComponent });`;
    expect(parseWidgetTags(source)).toEqual(['shop-cart']);
  });

  it('parseWidgetTags reads a single line, a trailing comma and comments between keys', () => {
    expect(parseWidgetTags(`defineWidgets({ 'shop-cart': X })`)).toEqual(['shop-cart']);
    expect(parseWidgetTags(`defineWidgets({ 'shop-cart': X, 'shop-badge': Y, })`)).toEqual(['shop-cart', 'shop-badge']);
    const source = `defineWidgets({
  // The cart, with its 'not-a-tag': comment
  'shop-cart': X, /* 'nor-this': Y, */
  /* the badge */ 'shop-badge': Y,
})`;
    expect(parseWidgetTags(source)).toEqual(['shop-cart', 'shop-badge']);
  });

  it('parseWidgetTags skips strings, template literals and brackets in the values', () => {
    const source = "defineWidgets({\n" +
      "  'shop-cart': make(`a, ${ { 'x-y': 1 }['x-y'] } }`, \"b, }\", [1, { c: ')' }]),\n" +
      "  \"shop-badge\": Y,\n" +
      "})";
    expect(parseWidgetTags(source)).toEqual(['shop-cart', 'shop-badge']);
  });

  it('parseWidgetTags rejects a computed key, a spread or a bare key', () => {
    expect(() => parseWidgetTags('defineWidgets({ [TAG]: X })')).toThrow("as a quoted key ('my-widget': ...), found: [TAG]");
    expect(() => parseWidgetTags("defineWidgets({ 'shop-cart': X, ...more })")).toThrow('found: ...more');
    expect(() => parseWidgetTags('defineWidgets({ shopCart: X })')).toThrow('found: shopCart');
  });

  it('parseWidgetTags reads nothing from defineWidgets(map)', () => {
    expect(parseWidgetTags('const map = { "shop-cart": X };\ndefineWidgets(map);')).toEqual([]);
  });

  it('widgetTagProblems: custom element names, not reserved, unique', () => {
    expect(widgetTagProblems(['shop-cart', 'shop-badge'])).toEqual([]);
    expect(widgetTagProblems([])).toEqual(["defineWidgets() lists no element (each key is a quoted tag: 'my-widget': ...)"]);
    const problems = widgetTagProblems(['Shop-Cart', 'shop', '1-shop', 'font-face', 'a-b', 'a-b']);
    expect(problems.length).toBe(5);
    expect(problems[0]).toContain('"Shop-Cart" isn\'t a custom element name');
    expect(problems[1]).toContain('"shop"');
    expect(problems[2]).toContain('"1-shop"');
    expect(problems[3]).toContain('"font-face" is reserved');
    expect(problems[4]).toContain('"a-b" is listed twice');
  });

  it('widgetTagProblems rejects a "." (it would be a class in the CSS selector)', () => {
    const problems = widgetTagProblems(['shop.cart-x', 'shop_cart-x']);
    expect(problems.length).toBe(1);
    expect(problems[0]).toContain('"shop.cart-x" has a "."');
  });
});
