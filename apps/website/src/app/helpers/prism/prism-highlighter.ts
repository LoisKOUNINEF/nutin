export const PrismHighlighter = {
  /**
   * Highlights all code blocks within elements marked for Prism highlighting.
   * @param root Optional root container to scope the search.
   */
  apply(root: HTMLElement | Document = document): void {
    if (typeof window.Prism === 'undefined') {
      console.warn('PrismJS is not loaded. Make sure prism.js is included.');
      return;
    }

    const targets = root.querySelectorAll<HTMLElement>('[data-highlight="prism"]');
    
    targets.forEach(target => {
      window.Prism.highlightAllUnder(target);
    });
  },

  /**
   * Highlights every code block inside `element` (e.g. a rendered Markdown page).
   */
  highlight(element: HTMLElement): void {
    if (typeof window.Prism === 'undefined') {
      console.warn('PrismJS is not loaded. Make sure prism.js is included.');
      return;
    }
    window.Prism.highlightAllUnder(element);
  },

  /**
   * Highlights one `<code>`'s text as `language`, tokens only: unlike highlight(), no plugin runs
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

// Prism's tokens as nodes: a text node per string, a <span class="token <type> <alias>"> per token.
function tokenNodes(stream: PrismTokenStream): Node[] {
  if (typeof stream === 'string') return [document.createTextNode(stream)];
  if (Array.isArray(stream)) return stream.flatMap(tokenNodes);
  const span = document.createElement('span');
  span.classList.add('token', stream.type, ...[stream.alias ?? []].flat());
  span.append(...tokenNodes(stream.content));
  return [span];
}
