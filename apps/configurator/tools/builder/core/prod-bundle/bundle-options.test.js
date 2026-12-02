import { sharedDefine, slimNutinConfig, isPlainData, NATIVE_CLASS_FEATURES, classFeatureSupport, clientDefine, TRUSTED_TYPES_POLICY, trustedTypesPolicies } from './bundle-options.js';

describe('bundle-options', () => {
  it('classFeatureSupport marks every native class feature as supported by default', () => {
    const all = Object.fromEntries(NATIVE_CLASS_FEATURES.map((feature) => [feature, true]));
    expect(NATIVE_CLASS_FEATURES.length).toBe(9);
    expect(classFeatureSupport()).toEqual(all);
    expect(classFeatureSupport([])).toEqual(all);
  });

  it('classFeatureSupport leaves the lowered features out, for the target to decide', () => {
    const support = classFeatureSupport(['class-field', 'class-private-method']);
    expect('class-field' in support).toBe(false);
    expect('class-private-method' in support).toBe(false);
    expect(Object.keys(support).length).toBe(7);
    expect(support['class-private-field']).toBe(true);
  });

  it('sharedDefine sets NODE_ENV and the markdown sources from the build config', () => {
    expect(sharedDefine({ isProd: true })).toEqual({
      'process.env.NODE_ENV': '"production"',
      'globalThis.__NUTIN_MARKDOWN_SOURCES__': JSON.stringify('[]'),
    });
    expect(sharedDefine({ isProd: false })['process.env.NODE_ENV']).toBe('"development"');
  });

  it('clientDefine adds the prod flag to sharedDefine, which the SSR bundle does not get', () => {
    expect(clientDefine({ isProd: true, i18n: false })).toEqual({
      ...sharedDefine({ isProd: true, i18n: false }),
      'globalThis.__NUTIN_PROD__': 'true',
      'globalThis.__NUTIN_TRUSTED_TYPES__': 'false',
      'globalThis.__NUTIN_WIDGET_GLOBAL__': 'false',
      'globalThis.__NUTIN_WIDGET_SHADOW__': 'false',
    });
    expect(clientDefine({ isProd: false, i18n: false })['globalThis.__NUTIN_PROD__']).toBe('false');
    expect('globalThis.__NUTIN_PROD__' in sharedDefine({ isProd: true, i18n: false })).toBe(false);
  });

  it('clientDefine names the Trusted Types policy with trustedTypes, which the SSR bundle does not get', () => {
    expect(clientDefine({ isProd: true, trustedTypes: true })['globalThis.__NUTIN_TRUSTED_TYPES__']).toBe(JSON.stringify(TRUSTED_TYPES_POLICY));
    expect(TRUSTED_TYPES_POLICY).toBe('nutin-configurator');
    expect('globalThis.__NUTIN_TRUSTED_TYPES__' in sharedDefine({ isProd: true, trustedTypes: true })).toBe(false);
  });

  it('trustedTypesPolicies lists no policy when off, the app\'s own with true, then the array\'s names', () => {
    expect(trustedTypesPolicies(undefined)).toEqual([]);
    expect(trustedTypesPolicies(false)).toEqual([]);
    expect(trustedTypesPolicies(true)).toEqual([TRUSTED_TYPES_POLICY]);
    expect(trustedTypesPolicies([])).toEqual([TRUSTED_TYPES_POLICY]);
    expect(trustedTypesPolicies(['shop-widget', 'a11y-elements', 'x#=_/@.%9'])).toEqual([TRUSTED_TYPES_POLICY, 'shop-widget', 'a11y-elements', 'x#=_/@.%9']);
  });

  it('trustedTypesPolicies throws a UserError for anything but true, false or policy names', () => {
    for (const invalid of ['yes', 1, null, {}, [1], [''], ["'none'"], ["'allow-duplicates'"], ['*'], ['two words'], [TRUSTED_TYPES_POLICY], ['shop-widget', 'shop-widget']]) {
      let error;
      try {
        trustedTypesPolicies(invalid);
      } catch (e) {
        error = e;
      }
      expect(error?.name).toBe('UserError');
      expect(error.message).toContain('"trustedTypes"');
    }
  });

  it('clientDefine names the widget\'s global with widget.globalName, else false', () => {
    expect(clientDefine({ isProd: true, widget: { globalName: 'ShopWidgets' } })['globalThis.__NUTIN_WIDGET_GLOBAL__']).toBe('"ShopWidgets"');
    expect(clientDefine({ isProd: true, widget: { globalName: false } })['globalThis.__NUTIN_WIDGET_GLOBAL__']).toBe('false');
  });

  it('clientDefine turns the widget\'s shadow DOM code on with widget.encapsulation: \'shadow\'', () => {
    expect(clientDefine({ isProd: true, widget: { encapsulation: 'shadow' } })['globalThis.__NUTIN_WIDGET_SHADOW__']).toBe('true');
    expect(clientDefine({ isProd: true, widget: { encapsulation: 'light' } })['globalThis.__NUTIN_WIDGET_SHADOW__']).toBe('false');
  });

  it('slimNutinConfig drops tooling-only keys and keeps everything app code may read', () => {
    const slim = slimNutinConfig({
      i18n: true,
      generateSEOFiles: false,
      markdownSources: { sourceFolders: ['docs'] },
      myAppKey: 'kept',
      builder: { esbuild: { minify: true } },
      testinNutin: { includeApp: false },
      dockerPorts: [9090],
      trustedTypes: true,
    });

    expect(slim).toEqual({
      i18n: true,
      generateSEOFiles: false,
      myAppKey: 'kept',
    });
  });

  it('slimNutinConfig returns null when the remaining config is not plain data', () => {
    expect(slimNutinConfig({ i18n: false, onBuild: () => {} })).toBe(null);
    expect(slimNutinConfig({ i18n: false, pattern: /x/ })).toBe(null);
  });

  it('slimNutinConfig ignores non-plain values inside tooling-only keys', () => {
    expect(slimNutinConfig({ i18n: false, builder: { plugin: () => {} } })).toEqual({ i18n: false });
  });

  it('isPlainData accepts JSON-like values only', () => {
    expect(isPlainData({ a: [1, 'b', true, null, { c: 2 }] })).toBeTruthy();
    expect(isPlainData(undefined)).toBeFalsy();
    expect(isPlainData(new Date())).toBeFalsy();
    expect(isPlainData([() => {}])).toBeFalsy();
  });
});
