import { parseCss, findLeaks, findGlobalNameLeaks } from './css-leaks.js';

const tags = ['shop-cart', 'shop-badge'];

describe('css-leaks', () => {
  it('parseCss: rules, nested at-rule blocks, and statements', () => {
    const rules = parseCss('a{color:red}@media(x){b{c:d}}@layer x,y;@font-face{font-family:"q;}"}');
    expect(rules.map((rule) => rule.prelude)).toEqual(['a', '@media(x)', '@layer x,y', '@font-face']);
    expect(rules[1].children[0].prelude).toBe('b');
    expect(rules[3].body).toBe('font-family:"q;}"');
  });

  it('parseCss: escaped quotes and comments in a string or body don\'t end it', () => {
    const rules = parseCss('shop-cart .q::before{content:"\\"}"}div{a:b}shop-cart{/* } */c:d}');
    expect(rules.map((rule) => rule.prelude)).toEqual(['shop-cart .q::before', 'div', 'shop-cart']);
    expect(rules[0].body).toBe('content:"\\"}"');
    expect(findLeaks('shop-cart .q::before{content:"\\"}"}div{a:b}', { tags })).toEqual(['"div" isn\'t under shop-cart, shop-badge: it would style the host page']);
  });

  it('parseCss: each rule\'s source span, with what comes before it', () => {
    const css = 'a{b:c} /* x */ @layer y;';
    const [first, second] = parseCss(css);
    expect(css.slice(first.start, first.end)).toBe('a{b:c}');
    expect(css.slice(second.start, second.end)).toBe(' /* x */ @layer y;');
  });

  it('accepts selectors under a tag or :is() of the tags, and prefixed global names', () => {
    const css = 'shop-cart{all:initial}shop-cart>p{a:b}:is(shop-cart,shop-badge) .x,:is(shop-cart, shop-badge):hover{a:b}'
      + '@media(min-width:1px){shop-badge .y{a:b}}@keyframes shop-cart-in{to{opacity:1}}'
      + '@font-face{font-family:"shop-cart-font";src:url(assets/f.woff2)}@property --shop-cart-x{syntax:"*"}@layer a,b;';
    expect(findLeaks(css, { tags })).toEqual([]);
  });

  it('reports what reaches the host page, or never applies', () => {
    const problems = findLeaks('div{a:b}shop-cartx{a:b}@media(x){p{a:b}}:is(shop-cart,shop-badge) html{a:b}shop-cart :root{a:b}'
      + '@keyframes spin{to{opacity:1}}@font-face{font-family:Inter;src:url(/fonts/i.woff2)}@property --x{syntax:"*"}@import url(x.css);', { tags });
    expect(problems).toEqual([
      '"div" isn\'t under shop-cart, shop-badge: it would style the host page',
      '"shop-cartx" isn\'t under shop-cart, shop-badge: it would style the host page',
      '"p" isn\'t under shop-cart, shop-badge: it would style the host page',
      '":is(shop-cart,shop-badge) html" never matches: html is outside the widget',
      '"shop-cart :root" never matches: :root is outside the widget',
      '@keyframes "spin" is document-wide: start its name with shop-cart',
      'url(/fonts/i.woff2) resolves against the host page: write it relative (url(\'assets/…\')), it then resolves against widget.js',
      '@font-face family "Inter" is document-wide: start its name with shop-cart',
      '@property "--x" is document-wide: start its name with --shop-cart',
      '@import applies to the whole page',
    ]);
  });

  it('reports the element\'s siblings (+, ~): the host page\'s elements', () => {
    const problems = findLeaks('shop-cart+p{a:b}:is(shop-cart, shop-badge) ~ div{a:b}shop-cart .a+.b{a:b}shop-cart>p~p{a:b}', { tags });
    expect(problems).toEqual([
      '"shop-cart+p" styles the element\'s siblings: they\'re the host page\'s',
      '":is(shop-cart, shop-badge) ~ div" styles the element\'s siblings: they\'re the host page\'s',
    ]);
  });

  it('accepts Tailwind\'s @property --tw-* with tailwind, never its unprefixed keyframes', () => {
    const css = '@property --tw-font-weight{syntax:"*";inherits:false}@keyframes spin{to{transform:rotate(360deg)}}';
    expect(findLeaks(css, { tags, tailwind: true })).toEqual(['@keyframes "spin" is document-wide: start its name with shop-cart']);
    expect(findLeaks(css, { tags }).length).toBe(2);
  });

  it('findGlobalNameLeaks: only the document-wide names (shadow roots\' document.css)', () => {
    const css = 'shop-cart{all:initial;display:block}@font-face{font-family:Inter;src:url(f.woff2)}'
      + '@font-face{font-family:"shop-cart-font"}@property --x{syntax:"*"}@property --tw-y{syntax:"*"}';
    expect(findGlobalNameLeaks(css, { tags, tailwind: true })).toEqual([
      '@font-face family "Inter" is document-wide: start its name with shop-cart',
      '@property "--x" is document-wide: start its name with --shop-cart',
    ]);
    expect(findGlobalNameLeaks(css, { tags }).length).toBe(3);
  });
});
