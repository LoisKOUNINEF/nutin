import { createMockMethod } from './create-mock-method.js';

const METHODS = ['get', 'post', 'put', 'patch', 'delete', 'addRequestInterceptor', 'addResponseInterceptor', 'onDestroy'];
// Like HttpClient's, these return a remover: by default a no-op, so code that calls it works.
const RETURNS_REMOVER = new Set(['addRequestInterceptor', 'addResponseInterceptor']);
const noop = () => {};

// Mirrors HttpClient's public API; every method is a bare mock (configure responses
// with e.g. `client.get.mockReturnValue(Promise.resolve(data))`).
export class MockHttpClient {
  constructor() {
    for (const method of METHODS) {
      this[method] = createMockMethod(RETURNS_REMOVER.has(method) ? () => noop : undefined);
    }
    this.reset = this.reset.bind(this);
  }

  reset() {
    for (const method of METHODS) {
      this[method].mockReset();
    }
  }
}
