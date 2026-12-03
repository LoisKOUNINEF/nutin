export const PrismHighlighter = {
  /**
   * Highlights all code blocks within elements marked for Prism highlighting, with the toolbar and
   * copy button. Built with DOM calls, like highlightCode(): no innerHTML sink.
   * @param root Optional root container to scope the search.
   */
  apply(root: HTMLElement | Document = document): void {
    if (typeof window.Prism === 'undefined') {
      console.warn('PrismJS is not loaded. Make sure prism.js is included.');
      return;
    }

    root.querySelectorAll<HTMLElement>('[data-highlight="prism"]').forEach(highlightUnder);
  },

  /**
   * Highlights every code block inside `element` (e.g. a rendered Markdown page), as apply() does.
   */
  highlight(element: HTMLElement): void {
    if (typeof window.Prism === 'undefined') {
      console.warn('PrismJS is not loaded. Make sure prism.js is included.');
      return;
    }
    highlightUnder(element);
  },

  /**
   * Highlights one `<code>`'s text as `language`, tokens only: unlike highlight(), no plugin hook runs
   * (the toolbar and copy button wrap the <pre> in markup of their own). For code this site doesn't
   * render, such as an embedded widget's. Marks it data-prism-language="<language>" for styling.
   * The spans are built with DOM calls, never parsed from HTML: the text stays text, whatever it
   * holds, and no innerHTML sink is involved (nothing for a Trusted Types policy to allow).
   */
  highlightCode(code: HTMLElement, language: string): void {
    const grammar = window.Prism?.languages[language];
    if (!grammar) {
      console.warn(`PrismJS is not loaded, or has no "${language}" grammar. Make sure prism.js is included.`);
      return;
    }
    code.replaceChildren(...tokenNodes(window.Prism.tokenize(code.textContent ?? '', grammar)));
    code.dataset.prismLanguage = language;
  }
};

// Prism's own selector (highlightAllUnder): the <code>s with a language-/lang- class, on them or an ancestor.
const CODE_SELECTOR = 'code[class*="language-"], [class*="language-"] code, code[class*="lang-"], [class*="lang-"] code';

// Prism.highlightAllUnder(), minus its sink: highlightElement() sets innerHTML to the highlighted
// markup, which a Trusted Types CSP blocks. Same steps and hooks otherwise, so the toolbar and
// copy-to-clipboard plugins (on "complete") still add their buttons. Prism's "wrap" hook doesn't run
// (its only user: markup's title on entity tokens).
function highlightUnder(root: HTMLElement): void {
  const prism = window.Prism;
  root.querySelectorAll<HTMLElement>(CODE_SELECTOR).forEach((element) => {
    const language = prism.util.getLanguage(element);
    prism.util.setLanguage(element, language);
    if (element.parentElement?.localName === 'pre') prism.util.setLanguage(element.parentElement, language);
    const env: PrismHighlightEnv = { element, language, grammar: prism.languages[language], code: element.textContent ?? '' };
    prism.hooks.run('before-sanity-check', env);
    // Read again, as Prism does: a hook may have moved the element.
    const pre = env.element.parentElement;
    if (pre?.localName === 'pre' && !pre.hasAttribute('tabindex')) pre.setAttribute('tabindex', '0');
    if (!env.code) {
      prism.hooks.run('complete', env);
      return;
    }
    prism.hooks.run('before-highlight', env);
    // Without a grammar, Prism writes the code back as it is: the text stays.
    if (env.grammar) env.element.replaceChildren(...tokenNodes(prism.tokenize(env.code, env.grammar)));
    prism.hooks.run('after-highlight', env);
    prism.hooks.run('complete', env);
  });
}

// Prism's tokens as nodes: a text node per string, a <span class="token <type> <alias>"> per token.
function tokenNodes(stream: PrismTokenStream): Node[] {
  if (typeof stream === 'string') return [document.createTextNode(stream)];
  if (Array.isArray(stream)) return stream.flatMap(tokenNodes);
  const span = document.createElement('span');
  span.classList.add('token', stream.type, ...[stream.alias ?? []].flat());
  span.append(...tokenNodes(stream.content));
  return [span];
}
