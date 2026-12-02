declare namespace Nutin {
  interface AppEventMap {}
}

// Prism
declare interface Window {
  Prism: {
    highlightAll(): void;
    highlightAllUnder(container: HTMLElement | DocumentFragment): void;
    tokenize(text: string, grammar: PrismGrammar): PrismTokenStream;
    languages: Record<string, PrismGrammar | undefined>;
  };
}

// What Prism.tokenize() returns: plain strings, and tokens that nest more of them.
declare type PrismGrammar = object;
declare type PrismTokenStream = string | PrismToken | Array<string | PrismToken>;
declare interface PrismToken {
  type: string;
  alias?: string | string[];
  content: PrismTokenStream;
}
