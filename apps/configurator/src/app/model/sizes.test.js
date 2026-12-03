import { formatBytes, transferOf, transferText } from '#root/dist/src/app/model/sizes.js';

describe('sizes', () => {
  it('transferOf: no entry, a hidden cross-origin one, sizes the browser doesn\'t report, a cache hit, a network load', () => {
    expect(transferOf(undefined)).toEqual({ kind: 'missing' });
    expect(transferOf({ requestStart: 0, transferSize: 0, encodedBodySize: 0, decodedBodySize: 0 })).toEqual({ kind: 'hidden' });
    expect(transferOf({ requestStart: 13749, transferSize: 0, encodedBodySize: 0, decodedBodySize: 0 })).toEqual({ kind: 'unreported' });
    expect(transferOf({ requestStart: 315.3, transferSize: 0, encodedBodySize: 13204, decodedBodySize: 46009 })).toEqual({ kind: 'cache', transferred: 0, encoded: 13204, decoded: 46009 });
    expect(transferOf({ requestStart: 315.3, transferSize: 13500, encodedBodySize: 13204, decodedBodySize: 46009 })).toEqual({ kind: 'network', transferred: 13500, encoded: 13204, decoded: 46009 });
  });

  it('transferText says what each case means', () => {
    expect(transferText({ kind: 'missing' })).toBe('Not recorded by this page.');
    expect(transferText({ kind: 'hidden' })).toContain('Timing-Allow-Origin');
    expect(transferText({ kind: 'unreported' })).toBe('Not reported by this browser.');
    expect(transferText({ kind: 'cache', transferred: 0, encoded: 13204, decoded: 46009 })).toBe('From the browser\'s cache: nothing transferred (13,204 B compressed, 46,009 B decoded).');
    expect(transferText({ kind: 'network', transferred: 13500, encoded: 13204, decoded: 46009 })).toBe('13,500 B transferred, headers included (13,204 B compressed, 46,009 B decoded).');
  });

  it('formatBytes groups thousands', () => {
    expect(formatBytes(46009)).toBe('46,009 B');
    expect(formatBytes(0)).toBe('0 B');
  });
});
