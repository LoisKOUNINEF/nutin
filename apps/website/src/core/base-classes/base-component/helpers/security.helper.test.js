import * as SecurityHelper from '#root/dist/src/core/base-classes/base-component/helpers/security.helper.js';
import { html, raw } from '#root/dist/src/core/base-classes/base-component/helpers/html.helper.js';

describe('SecurityHelper', () => {
  it('sanitizeTemplate returns an empty string for null and undefined', () => {
    expect(SecurityHelper.sanitizeTemplate(null)).toBe('');
    expect(SecurityHelper.sanitizeTemplate(undefined)).toBe('');
  });

  it('sanitizeTemplate stringifies non-string values before sanitizing', () => {
    expect(SecurityHelper.sanitizeTemplate(42)).toBe('42');
    expect(SecurityHelper.sanitizeTemplate(true)).toBe('true');
  });

  it('sanitizeTemplate defaults to the "normal" trust level', () => {
    const result = SecurityHelper.sanitizeTemplate('<div><script>alert(1)</script></div>');
    expect(result).toBe('<div></div>');
  });

  it('sanitizeTemplate "trusted" level leaves the template completely unchanged', () => {
    const template = '<script>alert(1)</script><div onclick="x()">hi</div>';
    expect(SecurityHelper.sanitizeTemplate(template, 'trusted')).toBe(template);
  });

  it('sanitizeTemplate strips every unsafe attribute and element, adjacent or nested ones included', () => {
    const result = SecurityHelper.sanitizeTemplate(
      '<div><a onclick="x()" onmouseover="x()" href="javascript:x()" srcdoc="x" title="t">a</a></div>'
        + '<script>x()</script><style>a{}</style><b onload="x()"><i><u onfocus="x()">u</u></i></b>'
        + '<template><p><template><img src="x" onerror="x()"></template></p></template>',
      'normal'
    );
    expect(result).toBe(
      '<div><a title="t">a</a></div><b><i><u>u</u></i></b><template><p><template><img src="x"></template></p></template>'
    );
  });

  it('sanitizeTemplate "normal" level strips <script> tags', () => {
    const result = SecurityHelper.sanitizeTemplate('<p>hi</p><script>alert(1)</script>', 'normal');
    expect(result).toBe('<p>hi</p>');
  });

  it('sanitizeTemplate "normal" level strips inline on* event handlers', () => {
    const result = SecurityHelper.sanitizeTemplate('<button onclick="doBad()">Click</button>', 'normal');
    expect(result).toContain('<button');
    expect(result.includes('onclick')).toBe(false);
  });

  it('sanitizeTemplate "normal" level keeps iframes (only "strict" removes them)', () => {
    const result = SecurityHelper.sanitizeTemplate('<iframe src="https://example.com"></iframe>', 'normal');
    expect(result).toContain('<iframe');
  });

  it('sanitizeTemplate "strict" level also strips iframe, object and embed tags', () => {
    const result = SecurityHelper.sanitizeTemplate(
      '<iframe src="x"></iframe><object data="x"></object><embed src="x">',
      'strict'
    );
    expect(result.includes('<iframe')).toBe(false);
    expect(result.includes('<object')).toBe(false);
    expect(result.includes('<embed')).toBe(false);
  });

  it('sanitizeTemplate "strict" level strips javascript: hrefs and data: srcs', () => {
    const result = SecurityHelper.sanitizeTemplate(
      '<a href="javascript:alert(1)">link</a><img src="data:text/html,evil">',
      'strict'
    );
    expect(result.includes('javascript:')).toBe(false);
    expect(result.includes('src="data:')).toBe(false);
  });

  it('sanitizeTemplate "strict" level still strips scripts and inline handlers like normal', () => {
    const result = SecurityHelper.sanitizeTemplate(
      '<script>bad()</script><div onmouseover="bad()">hi</div>',
      'strict'
    );
    expect(result.includes('<script>')).toBe(false);
    expect(result.includes('onmouseover')).toBe(false);
  });

  it('sanitizeTemplate "normal" level strips unquoted event handler attributes', () => {
    const result = SecurityHelper.sanitizeTemplate('<img src=x onerror=alert(1)>', 'normal');
    expect(result.includes('onerror')).toBe(false);
  });

  it('sanitizeTemplate "normal" level is not fooled by nested-tag script reassembly', () => {
    const result = SecurityHelper.sanitizeTemplate(
      '<scr<script></script>ipt>alert(document.domain)</scr<script></script>ipt>',
      'normal'
    );
    // A naive substring check is misleading here: the sanitized output can still
    // contain the literal text "<script>" as part of an inert malformed tag name
    // (e.g. "SCR<SCRIPT"), which HTML parsers never re-interpret as a real <script>
    // element. Re-parse the result and assert no live <script> element exists.
    const reparsed = document.createElement('template');
    reparsed.innerHTML = result;
    expect(reparsed.content.querySelector('script')).toBe(null);
  });

  it('sanitizeTemplate "normal" level is not fooled by nested-tag event handler reassembly', () => {
    const result = SecurityHelper.sanitizeTemplate(
      '<img src=x onerr<script>x</script>or=alert(1)>',
      'normal'
    );
    expect(result.includes('onerror')).toBe(false);
  });

  it('sanitizeTemplate "strict" level strips whitespace-obfuscated javascript: URLs', () => {
    const result = SecurityHelper.sanitizeTemplate('<a href="java\tscript:alert(1)">x</a>', 'strict');
    expect(result.includes('javascript:')).toBe(false);
  });

  it('sanitizeTemplate "strict" level strips javascript: from action/formaction/poster/background too', () => {
    const result = SecurityHelper.sanitizeTemplate('<form action="javascript:alert(1)">x</form>', 'strict');
    expect(result.includes('javascript:')).toBe(false);
  });

  it('sanitizeTemplate "normal" level strips javascript: hrefs, including whitespace-obfuscated ones', () => {
    const result = SecurityHelper.sanitizeTemplate(
      '<a href="javascript:alert(1)">a</a><a href=" java\tscript:alert(1)">b</a>',
      'normal'
    );
    expect(result).toBe('<a>a</a><a>b</a>');
  });

  it('sanitizeTemplate "normal" level strips javascript: from form action and formaction', () => {
    const result = SecurityHelper.sanitizeTemplate(
      '<form action="javascript:alert(1)"><button formaction="javascript:alert(1)">x</button></form>',
      'normal'
    );
    expect(result.includes('javascript:')).toBe(false);
  });

  it('sanitizeTemplate "normal" level strips javascript: from svg xlink:href', () => {
    const result = SecurityHelper.sanitizeTemplate(
      '<svg><a xlink:href="javascript:alert(1)"><text>x</text></a></svg>',
      'normal'
    );
    expect(result.includes('javascript:')).toBe(false);
  });

  it('sanitizeTemplate "normal" level keeps safe and data: URLs', () => {
    const result = SecurityHelper.sanitizeTemplate(
      '<a href="https://example.com">a</a><img src="data:image/png;base64,AAAA">',
      'normal'
    );
    expect(result).toContain('href="https://example.com"');
    expect(result).toContain('src="data:image/png;base64,AAAA"');
  });

  it('sanitizeTemplate "normal" and "strict" levels strip srcdoc, even when its markup is escaped', () => {
    const template = '<iframe srcdoc="&lt;script&gt;alert(1)&lt;/script&gt;"></iframe>';
    expect(SecurityHelper.sanitizeTemplate(template, 'normal')).toBe('<iframe></iframe>');
    expect(SecurityHelper.sanitizeTemplate(template, 'strict')).toBe('');
  });

  it('sanitizeTemplate "trusted" level keeps javascript: URLs and srcdoc', () => {
    const template = '<a href="javascript:void(0)">a</a><iframe srcdoc="x"></iframe>';
    expect(SecurityHelper.sanitizeTemplate(template, 'trusted')).toBe(template);
  });

  it('sanitizeTemplate "normal" level strips svg <set>/<animate> that rewrite href', () => {
    const result = SecurityHelper.sanitizeTemplate(
      '<svg><a>' +
        '<set attributeName="href" to="javascript:alert(1)"/>' +
        '<animate attributeName=" HREF " values="javascript:alert(1)"/>' +
        '<animate attributeName="xlink:href" from="javascript:alert(1)" to="x"/>' +
        '<text>x</text></a></svg>',
      'normal'
    );
    expect(result.includes('javascript:')).toBe(false);
    expect(result).toContain('<text>x</text>');
  });

  it('sanitizeTemplate "normal" level keeps svg animations of non-URL attributes', () => {
    const result = SecurityHelper.sanitizeTemplate(
      '<svg><circle r="5"><animate attributeName="opacity" values="0;1" dur="1s"></animate></circle></svg>',
      'normal'
    );
    expect(result).toContain('attributeName="opacity"');
  });

  it('sanitizeTemplate "normal" level keeps an svg <set> without attributeName', () => {
    const result = SecurityHelper.sanitizeTemplate('<svg><set to="1"></set></svg>', 'normal');
    expect(result).toContain('<set to="1">');
  });

  it('stripBindings removes Nutin binding attributes and keeps the rest', () => {
    const result = SecurityHelper.stripBindings(
      '<button class="b" data-event="click:_remove" data-component="x" data-catalog="y" data-bind="z" ' +
        'data-i18n="k" data-pipe="upper" data-pipe-source="s" data-id="7">x</button>'
    );
    expect(result).toBe('<button class="b" data-id="7">x</button>');
  });

  it('stripBindingsFrom strips an element in place, keeping class, style, other data-* and text', () => {
    const root = document.createElement('section');
    root.innerHTML = '<a href="/x" class="link" style="color: red" data-event="click:_go" data-i18n="nav.x" data-card-description>X</a>'
      + '<div data-component="child" data-catalog="items" data-bind="name" data-pipe="upper" data-pipe-source="v"></div>'
      + '<pre><code>&lt;div data-component="hello"&gt;&lt;/div&gt;</code></pre>'
      + '<template><i data-event="click:_x">i</i></template>';

    SecurityHelper.stripBindingsFrom(root);

    const link = root.querySelector('a');
    expect(link.getAttribute('class')).toBe('link');
    expect(link.getAttribute('style')).toBe('color: red');
    expect(link.hasAttribute('data-card-description')).toBe(true);
    expect(link.hasAttribute('data-event') || link.hasAttribute('data-i18n')).toBe(false);
    expect(root.querySelector('div').attributes.length).toBe(0);
    expect(root.querySelector('code').textContent).toBe('<div data-component="hello"></div>');
    expect(root.querySelector('template').innerHTML).toBe('<i>i</i>');
  });

  it('stripBindings also strips nested <template> content', () => {
    const result = SecurityHelper.stripBindings('<template><i data-event="click:_x">i</i></template>');
    expect(result).toBe('<template><i>i</i></template>');
  });

  it('sanitizeToFragment returns sanitized nodes without re-serializing them', () => {
    const fragment = SecurityHelper.sanitizeToFragment('<p onclick="x()">a</p><script>x()</script>', 'normal');
    expect(fragment.childNodes.length).toBe(1);
    expect(fragment.firstChild.outerHTML).toBe('<p>a</p>');
  });

  it('sanitizeToFragment keeps everything at "trusted" and handles null', () => {
    const fragment = SecurityHelper.sanitizeToFragment('<p onclick="x()">a</p>', 'trusted');
    expect(fragment.firstChild.getAttribute('onclick')).toBe('x()');
    expect(SecurityHelper.sanitizeToFragment(null).childNodes.length).toBe(0);
  });

  it('sanitizeToNodes sanitizes, and returns detached nodes without touching the parent', () => {
    const parent = document.createElement('div');
    parent.innerHTML = '<i>kept</i>';
    const nodes = SecurityHelper.sanitizeToNodes('<p onclick="x()">a</p><script>x()</script>text', parent);
    expect(nodes.length).toBe(2);
    expect(nodes[0].outerHTML).toBe('<p>a</p>');
    expect(nodes[1].textContent).toBe('text');
    expect(nodes[0].parentNode === parent).toBe(false);
    expect(parent.innerHTML).toBe('<i>kept</i>');
  });

  it('sanitizeToNodes parses in the context of the parent: table rows and SVG children', () => {
    const tbody = document.createElement('table').createTBody();
    const rows = SecurityHelper.sanitizeToNodes('<tr><td onclick="x()">1</td></tr>', tbody);
    expect(rows.length).toBe(1);
    expect(rows[0].localName).toBe('tr');
    expect(rows[0].outerHTML).toBe('<tr><td>1</td></tr>');

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const [circle] = SecurityHelper.sanitizeToNodes('<circle r="1" onload="x()"></circle>', svg);
    expect(circle.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(circle.hasAttribute('onload')).toBe(false);
  });

  it('sanitizeToNodes resolves raw() and html`` in context, stripping bindings and clobbering names from raw() only', () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const [circle] = SecurityHelper.sanitizeToNodes(raw('<circle r="1" id="body" data-event="click:_x"></circle>'), svg);
    expect(circle.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(circle.hasAttribute('id')).toBe(false);
    expect(circle.hasAttribute('data-event')).toBe(false);

    const parent = document.createElement('div');
    const [p] = SecurityHelper.sanitizeToNodes(html`<p id="title"><b>${'<i>'}</b>${raw('<a href="javascript:x()" name="createElement">a</a>')}</p>`, parent);
    expect(p.outerHTML).toBe('<p id="title"><b>&lt;i&gt;</b><a>a</a></p>');
  });

  it('sanitizeToNodes honours the trust level', () => {
    const markup = '<iframe src="https://example.com"></iframe><img src="data:image/png;base64,AA" onerror="x()">';
    const normal = SecurityHelper.sanitizeToNodes(markup, null);
    expect(normal.map((node) => node.outerHTML).join('')).toBe('<iframe src="https://example.com"></iframe><img src="data:image/png;base64,AA">');
    const strict = SecurityHelper.sanitizeToNodes(markup, null, 'strict');
    expect(strict.map((node) => node.outerHTML).join('')).toBe('<img>');
    const trusted = SecurityHelper.sanitizeToNodes('<b onclick="x()">b</b>', null, 'trusted');
    expect(trusted[0].getAttribute('onclick')).toBe('x()');
  });

  it('sanitizeToNodes returns nothing for null and undefined', () => {
    expect(SecurityHelper.sanitizeToNodes(null, null).length).toBe(0);
    expect(SecurityHelper.sanitizeToNodes(undefined, document.createElement('div')).length).toBe(0);
  });

  it('sanitizeTemplate "normal" level strips style, link, base and meta elements', () => {
    const result = SecurityHelper.sanitizeTemplate(
      '<style>p{}</style><link rel="stylesheet" href="/x.css"><base href="/x/"><meta http-equiv="refresh" content="0"><p>ok</p>',
      'normal'
    );
    expect(result).toBe('<p>ok</p>');
  });

  it('sanitizeTemplate "normal" level strips script and style inside svg', () => {
    const result = SecurityHelper.sanitizeTemplate('<svg><script>x()</script><style>a{}</style><circle r="1"></circle></svg>', 'normal');
    expect(result).toBe('<svg><circle r="1"></circle></svg>');
  });

  it('sanitizeTemplate "normal" and "strict" levels strip <noscript>', () => {
    const template = '<noscript><p>no js</p></noscript><p>ok</p>';
    expect(SecurityHelper.sanitizeTemplate(template, 'normal')).toBe('<p>ok</p>');
    expect(SecurityHelper.sanitizeTemplate(template, 'strict')).toBe('<p>ok</p>');
  });

  ['script', 'style', 'title', 'textarea', 'xmp', 'iframe', 'noembed', 'noframes', 'noscript', 'plaintext', 'STYLE'].forEach((tag) => {
    it(`sanitizeTemplate "normal" level drops an attribute whose value closes a raw-text <${tag}>`, () => {
      const result = SecurityHelper.sanitizeTemplate(`<p class="k" title="</${tag}><img src=x onerror=alert(1)>">x</p>`, 'normal');
      expect(result).toBe('<p class="k">x</p>');
    });
  });

  it('sanitizeTemplate keeps an attribute that only mentions a raw-text tag', () => {
    const result = SecurityHelper.sanitizeTemplate('<p title="use <style> sparingly, </styles> too">x</p>', 'normal');
    expect(result).toContain('title=');
  });

  it('sanitizeAttributes drops an attribute whose value closes a raw-text element', () => {
    expect(SecurityHelper.sanitizeAttributes('title="</noscript><img src=x onerror=alert(1)>" class="k"')).toBe('class="k"');
  });

  it('sanitizeTemplate "normal" level strips data: and javascript: documents from frames but keeps https ones', () => {
    const result = SecurityHelper.sanitizeTemplate(
      '<iframe src="data:text/html,x"></iframe><object data="data:text/html,x"></object>' +
        '<embed src="javascript:x()"><iframe src="https://example.com"></iframe>',
      'normal'
    );
    expect(result).toBe('<iframe></iframe><object></object><embed><iframe src="https://example.com"></iframe>');
  });

  it('sanitizeTemplate and stripBindings do not throw on a <template> inside svg', () => {
    const markup = '<svg><template><text data-event="click:_x" onclick="x()">t</text></template></svg>';
    expect(SecurityHelper.sanitizeTemplate(markup, 'normal')).toBe('<svg><template><text data-event="click:_x">t</text></template></svg>');
    expect(SecurityHelper.stripBindings(markup)).toBe('<svg><template><text onclick="x()">t</text></template></svg>');
  });

  it('escapeHtml escapes all special characters', () => {
    expect(SecurityHelper.escapeHtml(`<div class="a" data='b'>&</div>`))
      .toBe('&lt;div class=&quot;a&quot; data=&#039;b&#039;&gt;&amp;&lt;/div&gt;');
  });

  it('escapeHtml returns an empty string for null and undefined', () => {
    expect(SecurityHelper.escapeHtml(null)).toBe('');
    expect(SecurityHelper.escapeHtml(undefined)).toBe('');
  });

  it('escapeHtml stringifies non-string values before escaping', () => {
    expect(SecurityHelper.escapeHtml(123)).toBe('123');
  });

  // DOM clobbering: in a browser, a <form>'s named controls shadow its built-in properties
  // (<form><input name="attributes"> makes form.attributes the <input>). jsdom doesn't
  // implement that, so parsing is hooked to shadow them the way a browser would.
  // Through the prototypes: the forms being shadowed are walked again.
  const find = (root, selector) => Array.from(
    (root instanceof DocumentFragment ? DocumentFragment : Element).prototype.querySelectorAll.call(root, selector)
  );

  function shadowControlsOf(form) {
    find(form, '[name]').forEach((control) => {
      Object.defineProperty(form, control.getAttribute('name'), { configurable: true, value: control });
    });
  }

  function shadowFormControls(root) {
    find(root, 'form').forEach(shadowControlsOf);
    find(root, 'template').forEach((el) => shadowFormControls(el.content));
  }

  function withClobberingParser(fn) {
    const inner = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    const hooked = {
      configurable: true,
      get() { return inner.get.call(this); },
      set(value) {
        inner.set.call(this, value);
        // A <template>, or the element raw() is parsed in (parseInContext), a <form> included.
        if (this instanceof HTMLFormElement) shadowControlsOf(this);
        shadowFormControls(this instanceof HTMLTemplateElement ? this.content : this);
      },
    };
    Object.defineProperty(HTMLElement.prototype, 'innerHTML', hooked);
    try {
      return fn();
    } finally {
      delete HTMLElement.prototype.innerHTML;
    }
  }

  it('the clobbering parser hook shadows form properties like a browser does', () => {
    withClobberingParser(() => {
      const holder = document.createElement('template');
      holder.innerHTML = '<form><input name="attributes"></form>';
      const form = holder.content.firstElementChild;
      expect(form.attributes instanceof HTMLInputElement).toBe(true);
    });
  });

  ['normal', 'strict'].forEach((level) => {
    it(`sanitizeTemplate "${level}" strips a form's handlers and javascript: action when a control is named "attributes"`, () => {
      const result = withClobberingParser(() => SecurityHelper.sanitizeTemplate(
        '<form onclick="x()" onsubmit="x()" action="javascript:x()"><input name="attributes"><button>go</button></form>',
        level
      ));
      expect(result).toBe('<form><input name="attributes"><button>go</button></form>');
    });
  });

  // localName is covered in safe-dom.helper.test.js: shadowing it here breaks jsdom's own selector engine.
  it('sanitizeTemplate does not throw and still sanitizes when a form control is named removeAttribute or content', () => {
    const result = withClobberingParser(() => SecurityHelper.sanitizeTemplate(
      '<form onclick="x()"><input name="removeAttribute"></form>'
        + '<form onclick="x()"><input name="content"><img src="x" onerror="x()"></form>',
      'normal'
    ));
    expect(result).toBe(
      '<form><input name="removeAttribute"></form><form><input name="content"><img src="x"></form>'
    );
  });

  it('sanitizeTemplate strips handlers from a clobbered form inside <template> content', () => {
    const result = withClobberingParser(() => SecurityHelper.sanitizeTemplate(
      '<template><form onclick="x()"><input name="attributes"></form></template>',
      'normal'
    ));
    expect(result).toBe('<template><form><input name="attributes"></form></template>');
  });

  // raw() markup goes through the same sanitizeNode; its later [id],[name] lookups would make
  // jsdom's own selector engine read the shadowed `attributes`, which a browser never does.
  it('sanitizeToFragment keeps raw() content placed inside an author <form> whose raw controls shadow querySelectorAll/childNodes', () => {
    const fragment = withClobberingParser(() => SecurityHelper.sanitizeToFragment(
      html`<form>${raw('<input name="querySelectorAll"><input name="childNodes"><b onclick="x()">b</b>')}</form>`,
      'normal'
    ));
    expect(fragment.firstElementChild.innerHTML).toBe('<input><input><b>b</b>');
  });

  it('sanitizeToFragment drops raw() ids and names that would shadow document or form properties', () => {
    const fragment = SecurityHelper.sanitizeToFragment(
      html`<div>${raw('<img name="createElement" src="a.png"><a id="cookie" name="body">a</a><input name="parentElement"><input name="email" id="email-field"><b id="__NUTIN_I18N__">b</b>')}</div>`,
      'normal'
    );
    expect(fragment.firstElementChild.innerHTML).toBe(
      '<img src="a.png"><a>a</a><input><input name="email" id="email-field"><b>b</b>'
    );
  });

  it('clobbering names are dropped from raw() at "trusted" too, and inside its <template> content', () => {
    const fragment = SecurityHelper.sanitizeToFragment(
      html`<div>${raw('<template><img name="body"></template><form name="title"></form>')}</div>`,
      'trusted'
    );
    const div = fragment.firstElementChild;
    expect(div.querySelector('template').innerHTML).toBe('<img>');
    expect(div.querySelector('form').hasAttribute('name')).toBe(false);
  });

  it("the author's own template keeps names like title or action", () => {
    const fragment = SecurityHelper.sanitizeToFragment(html`<form><input name="title"><input name="action" id="body"></form>`, 'normal');
    expect(fragment.firstElementChild.innerHTML).toBe('<input name="title"><input name="action" id="body">');
  });

  it('String(raw()) drops clobbering names like the render path', () => {
    expect(String(html`<p>${raw('<img name="createElement" data-event="click:_x"><i id="ok">i</i>')}</p>`))
      .toBe('<p><img><i id="ok">i</i></p>');
  });

  it('stripRawMarkup strips bindings and clobbering names', () => {
    expect(SecurityHelper.stripRawMarkup('<a data-event="click:_x" name="forms" href="/x">a</a>')).toBe('<a href="/x">a</a>');
  });

  it('sanitizeToFragment still works once document.createElement is shadowed', () => {
    const shadow = document.createElement('img');
    Object.defineProperty(document, 'createElement', { configurable: true, value: shadow });
    try {
      const fragment = SecurityHelper.sanitizeToFragment('<p onclick="x()">p</p>', 'normal');
      expect(fragment.firstChild.outerHTML).toBe('<p>p</p>');
    } finally {
      delete document.createElement;
    }
  });
});

// Trusted Types: the define (globalThis.__NUTIN_TRUSTED_TYPES__) is the policy's name in builds with
// nutin.config.js "trustedTypes"; tests set it on globalThis. The policy is created once, on first use.
describe('SecurityHelper with Trusted Types', () => {
  function fakeTrustedTypes() {
    const fake = { policies: [], created: [] };
    fake.createPolicy = (name, rules) => {
      fake.policies.push(name);
      return { createHTML: (markup) => { fake.created.push(markup); return rules.createHTML(markup); } };
    };
    return fake;
  }

  it('asks for no policy without the define', () => {
    const fake = fakeTrustedTypes();
    globalThis.trustedTypes = fake;
    try {
      expect(SecurityHelper.sanitizeTemplate('<b>x</b>')).toBe('<b>x</b>');
      expect(fake.policies).toEqual([]);
    } finally {
      delete globalThis.trustedTypes;
    }
  });

  // Before the next test: once created, the policy is kept.
  it('assigns plain strings in a browser without Trusted Types', () => {
    globalThis.__NUTIN_TRUSTED_TYPES__ = 'nutin';
    try {
      expect(SecurityHelper.sanitizeTemplate('<b onclick="x()">x</b>')).toBe('<b>x</b>');
    } finally {
      delete globalThis.__NUTIN_TRUSTED_TYPES__;
    }
  });

  it('parses every string through one policy named by the define, and still sanitizes', () => {
    const fake = fakeTrustedTypes();
    globalThis.trustedTypes = fake;
    globalThis.__NUTIN_TRUSTED_TYPES__ = 'nutin';
    try {
      expect(SecurityHelper.sanitizeTemplate('<b onclick="x()">x</b>')).toBe('<b>x</b>');
      expect(SecurityHelper.sanitizeAttributes('title="t" onclick="x()"')).toBe('title="t"');
      expect(SecurityHelper.stripBindings('<i data-event="click:_x">i</i>')).toBe('<i>i</i>');
      expect(SecurityHelper.stripRawMarkup('<u data-bind="x">u</u>')).toBe('<u>u</u>');
      // raw() markup is parsed again in its parent's context (here a <td>, under a <tr>).
      const fragment = SecurityHelper.sanitizeToFragment(html`<table><tr>${raw('<td>cell</td>')}</tr></table>`);
      expect(fragment.querySelector('td').textContent).toBe('cell');
      expect(fake.policies).toEqual(['nutin']);
      expect(fake.created).toContain('<b onclick="x()">x</b>');
      expect(fake.created).toContain('<span title="t" onclick="x()"></span>');
    } finally {
      delete globalThis.trustedTypes;
      delete globalThis.__NUTIN_TRUSTED_TYPES__;
    }
  });
});

// linkedom (the SEO prerender's DOM) parses a <template>'s markup into the template's own
// children and serializes those for innerHTML/outerHTML; its content is a separate copy.
// Cleaning only the content would return, and prerender, the original markup.


describe('SecurityHelper with templates whose markup lives in their children (linkedom)', () => {
  function withLinkedomTemplates(fn) {
    const inner = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    Object.defineProperty(HTMLTemplateElement.prototype, 'innerHTML', {
      configurable: true,
      get() {
        const box = document.createElement('div');
        box.append(...Array.from(this.childNodes, (node) => node.cloneNode(true)));
        return inner.get.call(box);
      },
      set(value) {
        const parsed = document.createElement('template');
        inner.set.call(parsed, value);
        this.replaceChildren(...parsed.content.childNodes);
      },
    });
    try {
      return fn();
    } finally {
      delete HTMLTemplateElement.prototype.innerHTML;
    }
  }

  it('the hook puts parsed markup in the template itself, like linkedom', () => {
    withLinkedomTemplates(() => {
      const holder = document.createElement('template');
      holder.innerHTML = '<b onclick="x()">b</b>';
      expect(holder.childNodes.length).toBe(1);
      expect(holder.content.childNodes.length).toBe(0);
      expect(holder.innerHTML).toBe('<b onclick="x()">b</b>');
    });
  });

  it('sanitizeTemplate strips unsafe elements and attributes', () => {
    const result = withLinkedomTemplates(() => SecurityHelper.sanitizeTemplate(
      '<p onclick="x()">hi</p><script>x()</script><a href="javascript:x()">a</a><template><img src="x" onerror="x()"></template>',
      'normal'
    ));
    expect(result).toBe('<p>hi</p><a>a</a><template><img src="x"></template>');
  });

  it('sanitizeTemplate resolves and sanitizes raw() content', () => {
    const result = withLinkedomTemplates(() => SecurityHelper.sanitizeTemplate(
      html`<div>${raw('<img src="a.png" onerror="x()" name="createElement" data-event="click:_x">')}</div>`,
      'normal'
    ));
    expect(result).toBe('<div><img src="a.png"></div>');
  });

  it('stripBindings and stripRawMarkup strip the markup they return', () => {
    withLinkedomTemplates(() => {
      expect(SecurityHelper.stripBindings('<i data-event="click:_x" id="createElement">i</i>')).toBe('<i id="createElement">i</i>');
      expect(SecurityHelper.stripRawMarkup('<i data-event="click:_x" id="createElement">i</i>')).toBe('<i>i</i>');
    });
  });

  it("stripBindingsFrom and stripClobberingNamesFrom reach a nested template's own children", () => {
    const root = document.createElement('div');
    const template = document.createElement('template');
    const img = document.createElement('img');
    img.setAttribute('data-event', 'click:_x');
    img.setAttribute('name', 'body');
    template.appendChild(img);
    root.appendChild(template);

    SecurityHelper.stripBindingsFrom(root);
    SecurityHelper.stripClobberingNamesFrom(root);

    expect(img.hasAttribute('data-event')).toBe(false);
    expect(img.hasAttribute('name')).toBe(false);
  });
});
