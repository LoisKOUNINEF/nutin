import { sharedDefine, slimNutinConfig, slimSeoConfig, isPlainData, NATIVE_CLASS_FEATURES, classFeatureSupport, clientDefine, TRUSTED_TYPES_POLICY, trustedTypesPolicies } from './bundle-options.js';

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

  it('sharedDefine sets NODE_ENV, the i18n and SEO flags, the markdown sources and an empty data files map from the build config', () => {
    expect(sharedDefine({ isProd: true, i18n: false })).toEqual({
      'process.env.NODE_ENV': '"production"',
      'globalThis.__NUTIN_I18N__': 'false',
      'globalThis.__NUTIN_SEO__': 'false',
      'globalThis.__NUTIN_MARKDOWN_SOURCES__': JSON.stringify('[]'),
      'globalThis.__NUTIN_DATA_FILES__': JSON.stringify('{}'),
    });
    expect(sharedDefine({ isProd: false, i18n: true, generateSEO: true, markdownSources: { sourceFolders: ['docs', { folder: 'x', seo: false }] } })).toEqual({
      'process.env.NODE_ENV': '"development"',
      'globalThis.__NUTIN_I18N__': 'true',
      'globalThis.__NUTIN_SEO__': 'true',
      'globalThis.__NUTIN_MARKDOWN_SOURCES__': JSON.stringify('["docs",{"folder":"x","seo":false}]'),
      'globalThis.__NUTIN_DATA_FILES__': JSON.stringify('{}'),
    });
  });

  it('clientDefine adds the prod flag to sharedDefine, which the SSR bundle does not get', () => {
    expect(clientDefine({ isProd: true, i18n: false })).toEqual({
      ...sharedDefine({ isProd: true, i18n: false }),
      'globalThis.__NUTIN_PROD__': 'true',
      'globalThis.__NUTIN_TRUSTED_TYPES__': 'false',
    });
    expect(clientDefine({ isProd: false, i18n: false })['globalThis.__NUTIN_PROD__']).toBe('false');
    expect('globalThis.__NUTIN_PROD__' in sharedDefine({ isProd: true, i18n: false })).toBe(false);
  });

  it('clientDefine names the Trusted Types policy with trustedTypes, which the SSR bundle does not get', () => {
    expect(clientDefine({ isProd: true, trustedTypes: true })['globalThis.__NUTIN_TRUSTED_TYPES__']).toBe(JSON.stringify(TRUSTED_TYPES_POLICY));
    expect(TRUSTED_TYPES_POLICY).toBe('nutin');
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

  it('sharedDefine passes the data files map as a JSON string', () => {
    const dataFiles = { '/locales/en.json': '/locales/en.0123abcd.json' };
    expect(sharedDefine({ isProd: true, i18n: true, dataFiles })['globalThis.__NUTIN_DATA_FILES__'])
      .toBe(JSON.stringify(JSON.stringify(dataFiles)));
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
      a11y: { trustLevel: 'strict' },
    });

    expect(slim).toEqual({
      i18n: true,
      generateSEOFiles: false,
      myAppKey: 'kept',
    });
  });

  it('sharedDefine passes the a11y trust level when it is set, for the client and the SSR bundle', () => {
    expect(sharedDefine({ isProd: true, a11yTrustLevel: 'strict' })['globalThis.__NUTIN_A11Y_TRUST_LEVEL__']).toBe('"strict"');
    expect(clientDefine({ isProd: true, a11yTrustLevel: 'trusted' })['globalThis.__NUTIN_A11Y_TRUST_LEVEL__']).toBe('"trusted"');
    expect('globalThis.__NUTIN_A11Y_TRUST_LEVEL__' in sharedDefine({ isProd: true })).toBe(false);
  });

  it('slimNutinConfig returns null when the remaining config is not plain data', () => {
    expect(slimNutinConfig({ i18n: false, onBuild: () => {} })).toBe(null);
    expect(slimNutinConfig({ i18n: false, pattern: /x/ })).toBe(null);
  });

  it('slimNutinConfig ignores non-plain values inside tooling-only keys', () => {
    expect(slimNutinConfig({ i18n: false, builder: { plugin: () => {} } })).toEqual({ i18n: false });
  });

  it('slimSeoConfig keeps only each route\'s path and title when SEO generation is enabled', () => {
    const seo = {
      baseUrl: 'https://example.com',
      disallowBots: ['GPTBot'],
      routes: [{ path: '/', title: { en: 'Home' }, description: 'd', ogImage: '/og.jpg' }],
    };

    expect(slimSeoConfig(seo, true)).toEqual({ routes: [{ path: '/', title: { en: 'Home' } }] });
  });

  it('slimSeoConfig returns an empty object when SEO generation is disabled or routes are missing', () => {
    expect(slimSeoConfig({ routes: [{ path: '/', title: 'Home' }] }, false)).toEqual({});
    expect(slimSeoConfig({}, true)).toEqual({ routes: [] });
  });

  it('isPlainData accepts JSON-like values only', () => {
    expect(isPlainData({ a: [1, 'b', true, null, { c: 2 }] })).toBeTruthy();
    expect(isPlainData(undefined)).toBeFalsy();
    expect(isPlainData(new Date())).toBeFalsy();
    expect(isPlainData([() => {}])).toBeFalsy();
  });
});
