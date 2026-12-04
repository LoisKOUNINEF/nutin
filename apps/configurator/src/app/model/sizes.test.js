import { formatBytes } from '#root/dist/src/app/model/sizes.js';

describe('sizes', () => {
  it('formatBytes groups thousands', () => {
    expect(formatBytes(46009)).toBe('46,009 B');
    expect(formatBytes(0)).toBe('0 B');
  });
});
