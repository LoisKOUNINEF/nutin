import fs from 'node:fs';
import { PrismHighlighter } from '#root/dist/src/app/helpers/prism/prism-highlighter.js';

// The site's own prism.js (the bundle index.html loads), run as a classic script would.
function loadRealPrism() {
  const source = fs.readFileSync(new URL('./prism.js', import.meta.url), 'utf8');
  window.Prism = { manual: true };
  new Function('window', 'self', 'document', `${source}\nwindow.Prism = Prism;`)(window, window, document);
}

describe('PrismHighlighter', () => {
  beforeAll(() => {
    setupJsdom();
  });

  afterEach(() => {
    delete window.Prism;
    document.body.innerHTML = '';
  });

  it('apply warns and does nothing when Prism is not loaded', () => {
    const warnSpy = spyOn(console, 'warn').andCallFake(() => {});
    try {
      PrismHighlighter.apply();
    } finally {
      warnSpy.restore();
    }
    expect(warnSpy.callCount).toBe(1);
  });

  it('apply highlights the code blocks of every [data-highlight="prism"] target, and only those', () => {
    loadRealPrism();
    document.body.innerHTML = '<pre data-highlight="prism"><code class="language-bash" id="a">npm run dev # a</code></pre>'
      + '<pre><code class="language-bash" id="b">npm run dev # b</code></pre>'
      + '<article data-highlight="prism"><pre><code class="language-bash" id="c">npm run dev # c</code></pre></article>';

    PrismHighlighter.apply();
    expect(['a', 'b', 'c'].map((id) => Boolean(document.getElementById(id).querySelector('.token.comment')))).toEqual([true, false, true]);
  });

  it('apply is scoped to the given root', () => {
    loadRealPrism();
    document.body.innerHTML = '<pre data-highlight="prism"><code class="language-bash" id="outside">ls # x</code></pre>'
      + '<div id="root"><pre data-highlight="prism"><code class="language-bash" id="inside">ls # x</code></pre></div>';

    PrismHighlighter.apply(document.getElementById('root'));
    expect(document.querySelector('#inside .token.comment') !== null).toBe(true);
    expect(document.querySelector('#outside .token')).toBe(null);
  });

  it('highlight builds token spans with DOM calls, never through innerHTML, and keeps the text', () => {
    loadRealPrism();
    const element = document.createElement('div');
    const text = "const x = '<img src=x onerror=alert(1)>'; // done";
    element.innerHTML = '<pre><code class="lang-js"></code></pre>';
    element.querySelector('code').textContent = text;
    document.body.append(element);

    const descriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    const writes = [];
    Object.defineProperty(Element.prototype, 'innerHTML', { ...descriptor, set(value) { writes.push(value); descriptor.set.call(this, value); } });
    try {
      PrismHighlighter.highlight(element);
    } finally {
      Object.defineProperty(Element.prototype, 'innerHTML', descriptor);
    }
    expect(writes).toEqual([]);
    const code = element.querySelector('code');
    expect(code.textContent).toBe(text);
    expect(code.querySelector('img')).toBe(null);
    expect(code.querySelector('.token.string').textContent).toBe("'<img src=x onerror=alert(1)>'");
    expect(code.querySelector('.token.comment').textContent).toBe('// done');
  });

  it('highlight sets the language on the code and its pre, makes the pre focusable, and adds the toolbar and copy button', () => {
    loadRealPrism();
    const element = document.createElement('div');
    element.innerHTML = '<pre><code class="language-bash">npm run build</code></pre><pre tabindex="-1"><code class="language-nginx">listen 80;</code></pre>';
    document.body.append(element);

    PrismHighlighter.highlight(element);
    const [first, second] = element.querySelectorAll('pre');
    expect(first.classList.contains('language-bash')).toBe(true);
    expect(first.getAttribute('tabindex')).toBe('0');
    expect(second.getAttribute('tabindex')).toBe('-1');
    expect(first.parentElement.classList.contains('code-toolbar')).toBe(true);
    expect(first.parentElement.querySelector('.toolbar .copy-to-clipboard-button') !== null).toBe(true);

    // Again (a re-render's highlight): one toolbar per block.
    PrismHighlighter.highlight(element);
    expect(element.querySelectorAll('.code-toolbar').length).toBe(2);
    expect(element.querySelectorAll('.copy-to-clipboard-button').length).toBe(2);
  });

  it('highlight leaves code without a grammar or text as it is, with the toolbar still added', () => {
    loadRealPrism();
    const element = document.createElement('div');
    element.innerHTML = '<pre><code class="language-unknownlang">&lt;b&gt;x&lt;/b&gt;</code></pre><pre><code class="language-bash"></code></pre>';
    document.body.append(element);

    PrismHighlighter.highlight(element);
    const [unknown, empty] = element.querySelectorAll('code');
    expect(unknown.innerHTML).toBe('&lt;b&gt;x&lt;/b&gt;');
    expect(empty.innerHTML).toBe('');
    expect(element.querySelectorAll('.code-toolbar').length).toBe(2);
  });

  it('highlight warns and does nothing when Prism is not loaded', () => {
    const warnSpy = spyOn(console, 'warn').andCallFake(() => {});
    try {
      PrismHighlighter.highlight(document.createElement('div'));
    } finally {
      warnSpy.restore();
    }
    expect(warnSpy.callCount).toBe(1);
  });

  it('highlightCode builds token spans from the text, with the real Prism, and marks the language', () => {
    loadRealPrism();
    const code = document.createElement('code');
    code.textContent = 'npm run build # then serve';
    PrismHighlighter.highlightCode(code, 'bash');
    expect(code.dataset.prismLanguage).toBe('bash');
    expect(code.querySelector('.token.comment').textContent).toBe('# then serve');
    expect(code.textContent).toBe('npm run build # then serve');
  });

  it('highlightCode keeps markup-looking text as text: nothing is parsed as HTML', () => {
    loadRealPrism();
    const code = document.createElement('code');
    const text = "// <img src=x onerror=alert(1)>\nexport default { name: '<script>x</script>' }";
    code.textContent = text;
    PrismHighlighter.highlightCode(code, 'javascript');
    expect(code.querySelector('img, script')).toBe(null);
    expect(code.textContent).toBe(text);
    expect([...code.querySelectorAll('*')].every((el) => el.tagName === 'SPAN' && el.className.startsWith('token'))).toBe(true);
    expect(code.querySelector('.token.string').textContent).toBe("'<script>x</script>'");
  });

  it('highlightCode warns and leaves the code as it is without Prism, or without the grammar', () => {
    const warnSpy = spyOn(console, 'warn').andCallFake(() => {});
    const code = document.createElement('code');
    code.textContent = 'npm run dev';
    try {
      PrismHighlighter.highlightCode(code, 'bash');
      window.Prism = { languages: {} };
      PrismHighlighter.highlightCode(code, 'bash');
    } finally {
      warnSpy.restore();
    }
    expect(warnSpy.callCount).toBe(2);
    expect(code.innerHTML).toBe('npm run dev');
    expect(code.dataset.prismLanguage).toBe(undefined);
  });
});
