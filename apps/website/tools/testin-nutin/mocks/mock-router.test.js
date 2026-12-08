import { MockRouter } from './mock-router.js';

describe('MockRouter', () => {
  it('stores the routes passed to the constructor', () => {
    const routes = { '/home': {} };
    const router = new MockRouter(routes);

    expect(router.routes).toBe(routes);
  });

  it('navigate/reload are independent trackable mocks', async () => {
    const router = new MockRouter();
    await router.navigate('/about');

    expect(router.navigate.calls).toEqual([['/about']]);
    expect(router.reload.calls).toEqual([]);
  });

  it('getCurrentParams/getParam read the params seeded with setParams()', () => {
    const router = new MockRouter();
    router.setParams({ id: '42' });

    expect(router.getCurrentParams()).toEqual({ id: '42' });
    expect(router.getParam('id')).toBe('42');
    expect(router.getParam('missing')).toBe(undefined);
  });

  it('getCurrentParams returns a copy', () => {
    const router = new MockRouter();
    router.setParams({ id: '42' });
    router.getCurrentParams().id = 'changed';

    expect(router.getParam('id')).toBe('42');
  });

  it('getQueryParams/getQueryParam read the query seeded with setQueryParams()', () => {
    const router = new MockRouter();
    router.setQueryParams({ tab: 'settings' });

    expect(router.getQueryParams()).toEqual({ tab: 'settings' });
    expect(router.getQueryParam('tab')).toBe('settings');
    expect(router.getQueryParam('missing')).toBe(undefined);
  });

  it('getQueryParams returns a copy', () => {
    const router = new MockRouter();
    router.setQueryParams({ tab: 'settings' });
    router.getQueryParams().tab = 'changed';

    expect(router.getQueryParam('tab')).toBe('settings');
  });

  it('reset() clears every mock method and the seeded params and query', async () => {
    const router = new MockRouter();
    await router.navigate('/about');
    router.setParams({ id: '42' });
    router.setQueryParams({ tab: 'settings' });
    router.getQueryParam('tab');

    router.reset();

    expect(router.navigate.calls).toEqual([]);
    expect(router.getQueryParam.calls).toEqual([]);
    expect(router.getCurrentParams()).toEqual({});
    expect(router.getQueryParams()).toEqual({});
  });
});
