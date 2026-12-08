import * as fs from 'fs';
import path from 'path';
import { print } from './print.js';
import { errorExit } from './error-exit.js';

// Guards the whole build pipeline against concurrent invocations — e.g. a manual
// `npm run build` running alongside the dev watcher's auto-rebuild,
// or multiple orphaned watcher.js processes each kicking off their own build.
// copy-static.js starts every run by wiping and recreating dist-build;
// two builds doing that at once corrupt each other's output (missing/non-empty dist-build,
// merge-templates.js "has both an inline and external template" conflicts, etc).
// testin-nutin's runner takes the same lock (holder "tests") while it reads dist/: a build
// finishing mid-run (the dev watcher's, after an edit) would otherwise delete dist/ under it.
const LOCK_DIR = path.resolve('.build-lock');
const STALE_MS = 5 * 60 * 1000; // a full build takes seconds — anything older is a dead leftover
const POLL_MS = 200;
const MAX_WAIT_MS = 2 * 60 * 1000;

// Whether a lock should be broken. A test run can outlast STALE_MS (a coverage run on a big
// app), so a live one is never stale by age; a build is, in case its pid was reused.
// Without a pid yet (the holder is mid-acquire), only the age counts.
export function isLockStale({ ageMs, holder, hasPid, holderAlive }) {
  if (hasPid && !holderAlive) return true;
  if (hasPid && holder === 'tests') return false;
  return ageMs > STALE_MS;
}

// A build waits for a test run as long as it takes: MAX_WAIT_MS is meant for a stuck build.
export function waitsWithoutDeadline(holder) {
  return holder === 'tests';
}

function tryAcquire(holder) {
  try {
    fs.mkdirSync(LOCK_DIR);
    fs.writeFileSync(path.join(LOCK_DIR, 'holder'), holder);
    fs.writeFileSync(path.join(LOCK_DIR, 'pid'), String(process.pid));
    return true;
  } catch (err) {
    if (err.code === 'EEXIST') return false;
    throw err;
  }
}

// "build" or "tests" (written before the pid, so a lock with a pid always has one).
function readHolder() {
  try {
    return fs.readFileSync(path.join(LOCK_DIR, 'holder'), 'utf-8');
  } catch {
    return 'build';
  }
}

function isStale() {
  let mtimeMs;
  try {
    ({ mtimeMs } = fs.statSync(LOCK_DIR));
  } catch {
    return true; // lock vanished mid-check (released concurrently) — treat as free
  }
  const pid = readPid();
  return isLockStale({
    ageMs: Date.now() - mtimeMs,
    holder: readHolder(),
    hasPid: pid !== null,
    holderAlive: pid !== null && isAlive(pid),
  });
}

// The pid that wrote the lock, or null when it isn't written yet (holder is mid-acquire).
function readPid() {
  try {
    const pid = Number(fs.readFileSync(path.join(LOCK_DIR, 'pid'), 'utf-8'));
    return Number.isInteger(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

// A process killed hard (kill -9, a crash) never releases: the lock is freed right away
// when the pid that wrote it is gone instead of waiting out STALE_MS.
function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code !== 'ESRCH';
  }
}

function release() {
  try {
    fs.rmSync(LOCK_DIR, { recursive: true, force: true });
  } catch {
    // already released
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function waitMessage(waiter, current) {
  if (current === 'tests') return '\nTests are running — waiting for them to finish before building...';
  if (waiter === 'tests') return '\nA build is in progress — waiting for it to finish before running the tests...';
  return '\nAnother build is already in progress — waiting for it to finish...';
}

// holder: "build" (the builder) or "tests" (testin-nutin's runner, while it reads dist/).
export async function acquireBuildLock({ holder = 'build' } = {}) {
  let waitedOnBuildsMs = 0;
  let warnedFor = null;

  while (!tryAcquire(holder)) {
    if (isStale()) {
      release();
      continue;
    }

    const current = readHolder();
    if (warnedFor !== current) {
      print.boldInfo(waitMessage(holder, current));
      warnedFor = current;
    }

    // Only the time spent behind builds counts towards the deadline.
    if (!waitsWithoutDeadline(current)) waitedOnBuildsMs += POLL_MS;
    if (waitedOnBuildsMs > MAX_WAIT_MS) {
      // Reported like any other build error, not as an unhandled rejection.
      errorExit(
        `Timed out waiting for another build to finish (lock: ${LOCK_DIR}). ` +
        `If no other build is running, delete the "${path.basename(LOCK_DIR)}" folder and build again.`,
        'build-lock'
      );
    }

    await sleep(POLL_MS);
  }

  process.on('exit', release);
  // 'exit' doesn't fire when a signal terminates the process (Ctrl-C, dev-serve's group kill),
  // so release explicitly there too, then exit the way the signal would have.
  for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) {
    process.once(signal, () => {
      release();
      process.exit(code);
    });
  }
}
