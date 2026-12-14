import { isLockStale, waitsWithoutDeadline } from './build-lock.js';

const MINUTE = 60 * 1000;

describe('build-lock', () => {
  it('breaks a lock whose holder is gone, build or tests', () => {
    expect(isLockStale({ ageMs: 1000, holder: 'build', hasPid: true, holderAlive: false })).toBe(true);
    expect(isLockStale({ ageMs: 1000, holder: 'tests', hasPid: true, holderAlive: false })).toBe(true);
  });

  it('keeps a live test run\'s lock however long it runs', () => {
    expect(isLockStale({ ageMs: 60 * MINUTE, holder: 'tests', hasPid: true, holderAlive: true })).toBe(false);
  });

  it('breaks a live build\'s lock only after 5 minutes (its pid may have been reused)', () => {
    expect(isLockStale({ ageMs: 4 * MINUTE, holder: 'build', hasPid: true, holderAlive: true })).toBe(false);
    expect(isLockStale({ ageMs: 6 * MINUTE, holder: 'build', hasPid: true, holderAlive: true })).toBe(true);
  });

  it('judges a lock without a pid yet (mid-acquire) by its age alone', () => {
    expect(isLockStale({ ageMs: 1000, holder: 'tests', hasPid: false, holderAlive: false })).toBe(false);
    expect(isLockStale({ ageMs: 6 * MINUTE, holder: 'tests', hasPid: false, holderAlive: false })).toBe(true);
  });

  it('waits for a test run without a deadline, and for a build with one', () => {
    expect(waitsWithoutDeadline('tests')).toBe(true);
    expect(waitsWithoutDeadline('build')).toBe(false);
  });
});
