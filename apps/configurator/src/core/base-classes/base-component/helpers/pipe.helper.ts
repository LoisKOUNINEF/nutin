import * as DomHelper from './dom.helper.js';
import * as SafeDom from './safe-dom.helper.js';

type PipeApplier = (name: string, value: any, args: string[]) => string;

// Set when AppPipeRegistry is created (pipe-registry.ts), so the pass needs no import of it:
// a bundle that never uses AppPipeRegistry leaves the registry and the pass out.
let pipePass: ((element: HTMLElement) => void) | null = null;

export function enablePipes(apply: PipeApplier): void {
  pipePass = (element) => parsePipeAttributes(element, apply);
}

// BaseComponent's hydrate step.
export function runPipes(element: HTMLElement): void {
  if (pipePass) pipePass(element);
  else if (!globalThis.__NUTIN_PROD__ && SafeDom.querySelectorAllOf(element, '[data-pipe]').length) {
    console.warn('data-pipe is ignored: no pipes are registered. Register them with AppPipeRegistry.register() or registerPipes().');
  }
}

export function parsePipeAttributes(element: HTMLElement, apply: PipeApplier): void {
  SafeDom.querySelectorAllOf(element, '[data-pipe]').forEach(el => {
    // Nested components pipe their own content; piping it again here would
    // apply every pipe twice.
    if (DomHelper.isInsideNestedComponent(el, element)) return;

    const pipeRaw = SafeDom.getAttr(el, 'data-pipe');
    if (!pipeRaw) return;

    const pipes = pipeRaw.split('|').map(s => s.trim());
    const sourceAttr = SafeDom.getAttr(el, 'data-pipe-source');

    processPipes(el, pipes, sourceAttr, apply);
  });
}

function processPipes(
  el: Element, 
  pipes: string[], 
  sourceAttr: string | null,
  apply: PipeApplier
): void {
  let value: string;

  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    value = sourceAttr !== null ? sourceAttr : el.value;
  } else {
    value = sourceAttr !== null ? sourceAttr : SafeDom.textOf(el) || '';
  }

  for (const pipe of pipes) {
    const [pipeName, ...argParts] = pipe.split(':');

    if (!pipeName) {
      console.warn(`Empty pipe name in segment "${pipe}" - skipping.`);
      continue;
    }

    const args = argParts.length ? argParts.join(':').split(',') : [];
    value = apply(pipeName.trim(), value, args.map(a => a.trim()));
  }

  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    el.value = value;
  } else {
    SafeDom.setText(el, value);
  }
}
