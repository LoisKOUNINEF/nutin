// Where widget.js holds its CSS: the build bundles main.css into it as a string literal.

// The string literal widget.js holds the CSS in (the build bundles it as text), as [start, end), or
// null when it can't be found: found from a plain run at the CSS's start, then checked by decoding.
export function findCssLiteral(widgetJs, css) {
  const probe = css.slice(0, 200).match(/^[^"'`\\$\n\r\u0080-\uffff]*/)[0];
  if (probe.length < 16) return null;
  let at = widgetJs.indexOf(probe);
  for (; at !== -1; at = widgetJs.indexOf(probe, at + 1)) {
    const quote = widgetJs[at - 1];
    if (!['"', "'", '`'].includes(quote)) continue;
    let end = at;
    while (end < widgetJs.length && widgetJs[end] !== quote) end += widgetJs[end] === '\\' ? 2 : 1;
    const literal = widgetJs.slice(at - 1, end + 1);
    // A template literal with a substitution isn't plain text.
    if (quote === '`' && literal.includes('${')) continue;
    if (decodeStringLiteral(literal) === css) return [at - 1, end + 1];
  }
  return null;
}

// What a JS string literal ('…', "…" or a `…` without substitutions) holds, through JSON.parse: never
// evaluated. A '…' or `…` is first rewritten as "…". null for what JSON can't read (JS-only escapes:
// \x, \0, \v, \$, a line continuation, \' in "…"): the caller then counts all of widget.js.
export function decodeStringLiteral(literal) {
  try {
    return JSON.parse(literal[0] === '"' ? literal : toJsonString(literal));
  } catch {
    return null;
  }
}

const JSON_CONTROL_ESCAPES = { '\n': '\\n', '\r': '\\r', '\t': '\\t' };

// '…' or `…` → "…": its own quote unescaped, a bare " and raw control characters escaped.
function toJsonString(literal) {
  const quote = literal[0];
  const body = literal.slice(1, -1);
  let json = '"';
  for (let i = 0; i < body.length; i++) {
    const char = body[i];
    if (char === '\\' && body[i + 1] === quote) {
      json += quote;
      i++;
    } else if (char === '\\') {
      json += char + (body[i + 1] ?? '');
      i++;
    } else if (char === '"') {
      json += '\\"';
    } else if (char < ' ') {
      json += JSON_CONTROL_ESCAPES[char] ?? `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`;
    } else {
      json += char;
    }
  }
  return `${json}"`;
}
