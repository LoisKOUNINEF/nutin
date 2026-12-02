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

  it('apply highlights every [data-highlight="prism"] target', () => {
    const highlighted = [];
    window.Prism = { highlightAllUnder: (el) => highlighted.push(el) };
    document.body.innerHTML = '<pre data-highlight="prism"></pre><pre></pre><article data-highlight="prism"></article>';

    PrismHighlighter.apply();
    expect(highlighted.map((el) => el.tagName)).toEqual(['PRE', 'ARTICLE']);
  });

  it('apply is scoped to the given root', () => {
    const highlighted = [];
    window.Prism = { highlightAllUnder: (el) => highlighted.push(el) };
    document.body.innerHTML = '<pre data-highlight="prism"></pre><div id="root"><pre data-highlight="prism" id="inside"></pre></div>';

    PrismHighlighter.apply(document.getElementById('root'));
    expect(highlighted.map((el) => el.id)).toEqual(['inside']);
  });

  it('highlight highlights every code block inside the given element', () => {
    const highlighted = [];
    window.Prism = { highlightAllUnder: (el) => highlighted.push(el) };
    const element = document.createElement('div');
    PrismHighlighter.highlight(element);
    expect(highlighted).toEqual([element]);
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
