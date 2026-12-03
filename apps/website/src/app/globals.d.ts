declare namespace Nutin {
  interface AppEventMap {
    // The project the home page's "Start building" snippets show: the type, language and package manager
    // picked in the open configurator (its projectchange event), else webapp, TypeScript and npm.
    'home:project': {
      type: 'webapp' | 'extension' | 'widget';
      lang: 'ts' | 'js';
      packageManager: 'npm' | 'yarn' | 'pnpm' | 'bun';
    };
  }
}

// Prism
declare interface Window {
  Prism: {
    tokenize(text: string, grammar: PrismGrammar): PrismTokenStream;
    languages: Record<string, PrismGrammar | undefined>;
    util: {
      getLanguage(element: Element): string;
      setLanguage(element: Element, language: string): void;
    };
    hooks: {
      run(name: string, env: PrismHighlightEnv): void;
    };
  };
}

// What Prism's highlight hooks get (the toolbar plugin's "complete" hook reads element).
declare interface PrismHighlightEnv {
  element: HTMLElement;
  language: string;
  grammar: PrismGrammar | undefined;
  code: string;
}

// What Prism.tokenize() returns: plain strings, and tokens that nest more of them.
declare type PrismGrammar = object;
declare type PrismTokenStream = string | PrismToken | Array<string | PrismToken>;
declare interface PrismToken {
  type: string;
  alias?: string | string[];
  content: PrismTokenStream;
}
