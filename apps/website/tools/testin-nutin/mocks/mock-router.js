import { createMockMethod } from './create-mock-method.js';

// Mirrors Router's public API. Route params and query params are seeded with setParams() and
// setQueryParams(), and read back through the real getCurrentParams()/getParam() and
// getQueryParams()/getQueryParam() shapes.
export class MockRouter {
  constructor(routes = {}) {
    this.routes = routes;
    this._currentParams = {};
    this._currentQuery = {};

    this.navigate = createMockMethod(async () => {});
    this.reload = createMockMethod(async () => {});
    this.getCurrentParams = createMockMethod(() => ({ ...this._currentParams }));
    this.getParam = createMockMethod((key) => this._currentParams[key]);
    this.getQueryParams = createMockMethod(() => ({ ...this._currentQuery }));
    this.getQueryParam = createMockMethod((key) => this._currentQuery[key]);
    this.removeEventListeners = createMockMethod();
    this.onDestroy = createMockMethod();
  }

  setParams(params) {
    this._currentParams = { ...params };
  }

  setQueryParams(query) {
    this._currentQuery = { ...query };
  }

  reset() {
    this.navigate.mockReset();
    this.reload.mockReset();
    this.getCurrentParams.mockReset();
    this.getParam.mockReset();
    this.getQueryParams.mockReset();
    this.getQueryParam.mockReset();
    this.removeEventListeners.mockReset();
    this.onDestroy.mockReset();
    this._currentParams = {};
    this._currentQuery = {};
  }
}
