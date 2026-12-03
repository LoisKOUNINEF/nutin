import fs from 'fs';
import path from 'path';
import { JSDOM } from 'jsdom';
import { print } from '../../../utils/index.js';
import config from '#root/nutin.config.js';

let currentDom = null;
let initialDocument = null;
const nativeGlobalKeys = new Set(Object.getOwnPropertyNames(global));
// Node's own, put back by teardownJsdom().
const nodeEvents = { Event: global.Event, CustomEvent: global.CustomEvent };

export function setupJsdom(htmlPath = 'dist/src/index.html') {
  let html = fs.readFileSync(path.resolve(process.cwd(), htmlPath), 'utf8');
  // Tests mount into #app: added when index.html has none (a widget's demo page, a router-less app's own page).
  if (!/\sid=["']app["']/.test(html)) html = html.replace(/<\/body>/i, '<main id="app"></main></body>');

  const {
    runScripts,
    resources,
    freezeGlobals,
    pretendToBeVisual,
  } = config.testinNutin.jsdomOptions;

  const dom = new JSDOM(html, {
    url: 'http://localhost',
    runScripts: runScripts ? 'dangerously' : undefined,
    resources: resources ? 'usable' : undefined,
    pretendToBeVisual,
  });

  currentDom = dom;
  initialDocument = {
    head: dom.window.document.head.innerHTML,
    body: dom.window.document.body.innerHTML,
  };

  global.window = dom.window;
  global.document = dom.window.document;

  // DOM globals — re-synced every call so classes like HTMLInputElement always
  // match the current jsdom realm, not whichever realm happened to run first.
  // Real Node globals (console, setTimeout, fetch, ...) are left untouched, but for Event and
  // CustomEvent below.
  Object.getOwnPropertyNames(dom.window)
    .filter(prop => !nativeGlobalKeys.has(prop))
    .forEach(prop => {
      global[prop] = dom.window[prop];
  });

  // jsdom's: an element only dispatches its own realm's events, so `el.dispatchEvent(new CustomEvent(...))`
  // in app code would throw with Node's.
  global.Event = dom.window.Event;
  global.CustomEvent = dom.window.CustomEvent;

  global.localStorage = dom.window.localStorage;

  window.matchMedia ??= () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  });

  // jsdom already ships a real (but "not implemented") scrollTo, so ??= never
  // fires here — always override it with a working no-op.
  window.scrollTo = () => {};

  // jsdom doesn't implement Element.prototype.scrollIntoView at all (no layout
  // engine to compute a real scroll position), so any code calling it throws.
  window.Element.prototype.scrollIntoView ??= function () {};

  window.requestAnimationFrame ??= (cb) => setTimeout(cb, 0);
  window.cancelAnimationFrame ??= (id) => clearTimeout(id);

  window.IntersectionObserver ??= class {
    constructor() {}
    observe() {}
    unobserve() {}
    disconnect() {}
  };

  window.ResizeObserver ??= class {
    constructor() {}
    observe() {}
    unobserve() {}
    disconnect() {}
  };

  if (freezeGlobals) {
    Object.freeze(global.window);
    Object.freeze(global.document);
  }

  return dom;
}

export function teardownJsdom() {
  if (currentDom) {
    try {
      currentDom.window.close();
    } catch (err) {
      print.grayError(`[jsdom] window.close() failed: ${err.message}`);
    }
  }

  currentDom = null;
  initialDocument = null;

  delete global.window;
  delete global.document;
  delete global.localStorage;
  Object.assign(global, nodeEvents);
}

export function resetDom() {
  if (!global.document) return;

  document.body.innerHTML = '';
  document.head.innerHTML = '<meta charset="UTF-8">';

  if (global.localStorage) {
    localStorage.clear();
  }
}

// Puts back the document as setupJsdom() loaded it (index.html, with its #app), in the same window:
// suites of an isolated file share one (see executeQueue's windowPerSuite).
export function restoreDocument() {
  if (!global.document || !initialDocument) return;

  document.head.innerHTML = initialDocument.head;
  document.body.innerHTML = initialDocument.body;

  if (global.localStorage) {
    localStorage.clear();
  }
}

export function flushPromises() {
  return new Promise(setImmediate);
}

export const $ = (selector) => document.querySelector(selector);
export const $$ = (selector) => [...document.querySelectorAll(selector)];
