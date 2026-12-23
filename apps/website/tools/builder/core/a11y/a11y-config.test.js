import { resolveA11yTrustLevel } from './a11y-config.js';

describe('a11y-config', () => {
  it('resolveA11yTrustLevel: "a11y.trustLevel", undefined when unset; anything else is a UserError', () => {
    expect(resolveA11yTrustLevel(undefined)).toBe(undefined);
    expect(resolveA11yTrustLevel({})).toBe(undefined);
    for (const level of ['strict', 'normal', 'trusted']) expect(resolveA11yTrustLevel({ trustLevel: level })).toBe(level);
    for (const a11y of [null, true, 'strict', ['strict']]) {
      expect(() => resolveA11yTrustLevel(a11y)).toThrow('"a11y" must be an object');
    }
    for (const trustLevel of ['Strict', 'none', 1, null]) {
      expect(() => resolveA11yTrustLevel({ trustLevel })).toThrow('"a11y.trustLevel" must be one of');
    }
  });
});
