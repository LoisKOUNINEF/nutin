import { findCssLiteral, decodeStringLiteral } from './css-literal.js';

describe('css-literal', () => {
  const CSS = 'my-widget{all:initial;display:block}my-widget .card{content:"a\\"b";padding:4px}\n';

  it('findCssLiteral: the literal holding the CSS, whatever its quotes', () => {
    const doubleQuoted = `var a=1;var e=${JSON.stringify(CSS)};go(e);`;
    const [start, end] = findCssLiteral(doubleQuoted, CSS);
    expect(doubleQuoted.slice(start, end)).toBe(JSON.stringify(CSS));
    const single = "x('" + CSS.replace(/\\/g, '\\\\').replace(/\n/g, '\\n') + "')";
    expect(findCssLiteral(single, CSS)).toEqual([2, single.length - 1]);
    const template = 'x(`' + CSS.replace(/\\/g, '\\\\') + '`)';
    expect(findCssLiteral(template, CSS)).toEqual([2, template.length - 1]);
  });

  it('decodeStringLiteral: any quotes, through JSON.parse; null for what JSON can\'t read', () => {
    expect(decodeStringLiteral('"a\\"b\\nc"')).toBe('a"b\nc');
    expect(decodeStringLiteral("'it\\'s \"q\" \\\\'")).toBe('it\'s "q" \\');
    expect(decodeStringLiteral('`a\nb\tc \\` \\u00e9`')).toBe('a\nb\tc ` é');
    expect(decodeStringLiteral("'\\x41'")).toBe(null);
    expect(decodeStringLiteral('"never closed')).toBe(null);
    // Never evaluated: an expression is not a literal.
    expect(decodeStringLiteral('"a"+process.exit(1)+"b"')).toBe(null);
  });

  it('findCssLiteral: null when the CSS is not there, or too short to find', () => {
    expect(findCssLiteral('var e="other{}";', CSS)).toBe(null);
    expect(findCssLiteral('var e="a{}";', 'a{}')).toBe(null);
  });
});
