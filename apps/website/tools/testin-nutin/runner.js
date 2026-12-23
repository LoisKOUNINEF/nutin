import path from 'path';
// Before any test file: a11y-elements then loads on this app's sanitizer (see a11y-host-hook.js).
import './a11y-host-hook.js';
import {
  registerTestGlobals, getTestFiles, runQueuedTests, setCurrentTestFile, print,
  startCoverage, stopCoverage, buildCoverageReport, printCoverageReport, maybeWriteUncoveredReport,
  writeSummaryReport, setupJsdom, teardownJsdom, findChangedSinceBuild, formatError, hasOnlyTests,
  startIsolatedFiles, findSetupError, setupPathsOf, setupFilesFor, isAppTestFile, loadSetupFiles,
} from './core/index.js';
import config from '#root/nutin.config.js';
import { acquireBuildLock } from '../utils/build-lock.js';

const args = process.argv.slice(2);
const coverageEnabled = args.includes('--coverage') || Boolean(config.testinNutin.coverage?.enabled);
const verboseEnabled = args.includes('--verbose');
const fileFilters = args.filter(arg => arg !== '--coverage' && arg !== '--verbose');

// Tests import and run the compiled build output (dist/src/)
// and has no sourcemap back to the .ts sources
// measured: coverage measures the code these tests run (dist/src/core, dist/src/app), not tools/.
const origins = [];
const coverageDirs = [];

if (config.testinNutin.includeFramework) {
  const frameworkDir = path.join('src', 'core');
  origins.push({ dir: frameworkDir, measured: true });
  if (coverageEnabled) coverageDirs.push(path.join('dist', frameworkDir));
}

if (config.testinNutin.includeApp) {
  const appDir = path.join('src', 'app');
  origins.push({ dir: appDir, measured: true });
  if (coverageEnabled) coverageDirs.push(path.join('dist', appDir));
}

if (config.testinNutin.includeTools) origins.push({ dir: 'tools', measured: false });

registerTestGlobals();

const measuredFiles = new Set();
let testFiles = origins.flatMap(({ dir, measured }) => {
  const files = getTestFiles(path.join('..', dir));
  if (measured) files.forEach(file => measuredFiles.add(file));
  return files;
});

if (fileFilters.length) {
  testFiles = testFiles.filter(file => fileFilters.some(f => file.includes(f)));
  // A typo in a filter would otherwise pass with 0 tests.
  if (testFiles.length === 0) {
    print.boldError(`\nNo test file matches ${fileFilters.map((f) => `"${f}"`).join(', ')}.`);
    process.exit(1);
  }
}

// testinNutin.isolate: these files each run in their own worker and jsdom window,
// each with loadTimeout seconds to import its file (see core/queue/run-isolated.js).
// An array is the files alone, with the default loadTimeout.
const isolateConfig = config.testinNutin.isolate ?? {};
const isolate = Array.isArray(isolateConfig) ? { files: isolateConfig } : isolateConfig;
const isolateError = findIsolateError(isolate);
if (isolateError) {
  print.boldError(`\nnutin.config.js testinNutin.isolate ${isolateError}`);
  process.exit(1);
}
const isolatePatterns = isolate.files ?? [];
const isolateLoadTimeout = isolate.loadTimeout === undefined ? undefined : isolate.loadTimeout * 1000;
const isIsolated = (file) => isolatePatterns.some(pattern => file.includes(pattern));
const isolatedFiles = testFiles.filter(isIsolated);
// No selected test under src/core or src/app (only tools/ tests, or neither included):
// coverage would measure nothing and fail its threshold at 0%, so it's skipped.
const measureCoverage = coverageEnabled && testFiles.some(file => measuredFiles.has(file));
const inProcessFiles = testFiles.filter(file => !isIsolated(file));

// testinNutin.setup (optional): files run around the app's own tests (see core/setup-files.js),
// loaded only when the run has some.
const setupError = findSetupError(config.testinNutin.setup);
if (setupError) {
  print.boldError(`\nnutin.config.js testinNutin.setup ${setupError}`);
  process.exit(1);
}
const runsAppTests = testFiles.some(file => isAppTestFile(path.relative(process.cwd(), file)));
const setupPaths = runsAppTests ? setupPathsOf(config.testinNutin.setup) : [];

// What's wrong with testinNutin.isolate (once an array is read as its files), or null.
function findIsolateError(isolate) {
  if (typeof isolate !== 'object') {
    return 'must be an array of path substrings, or an object: { loadTimeout: 30, files: [...] }.';
  }

  const { files, loadTimeout } = isolate;
  if (files !== undefined && !Array.isArray(files)) {
    return 'files must be an array of path substrings.';
  }

  const isValidTimeout = typeof loadTimeout === 'number' && loadTimeout > 0;
  if (loadTimeout !== undefined && !isValidTimeout) {
    return 'loadTimeout must be a number of seconds above 0.';
  }

  return null;
}

async function loadTestFile(file) {
  setCurrentTestFile(file);
  await import(file);
}

async function runCoverage(testResults, isolatedCoverage) {
  // The same file may have run in the main thread and in workers: buildCoverageReport merges them.
  let scopedResults = [...await stopCoverage(coverageDirs), ...isolatedCoverage];
  if (fileFilters.length) {
    scopedResults = scopedResults.filter(({ filePath }) => fileFilters.some(f => filePath.includes(f)));
  }
  const report = buildCoverageReport(scopedResults);
  const globals = printCoverageReport(report);
  writeSummaryReport(report, globals, testResults);
  await maybeWriteUncoveredReport(report);

  const threshold = config.testinNutin.coverage?.threshold;
  if (typeof threshold === 'number') {
    const misses = Object.entries({
      lines: globals.globalLinesPct,
      functions: globals.globalFunctionsPct,
      branches: globals.globalBranchesPct,
    }).filter(([, pct]) => pct < threshold);

    if (misses.length) {
      print.boldError(`\n✗ Coverage below threshold (${threshold}%): ${misses.map(([k, pct]) => `${k} ${pct.toFixed(1)}%`).join(', ')}\n`);
      process.exit(1);
    }
  }
}

async function runTests() {
  // Only the app and framework tests run against dist/: the tools tests run from source.
  const readsDist = config.testinNutin.includeApp || config.testinNutin.includeFramework;
  // Held until the run exits: a build (the dev watcher's, after an edit) replaces dist/ as it
  // finishes, which would pull index.html and modules out from under the tests. A build
  // already running finishes first; one starting now waits for the tests.
  if (readsDist) await acquireBuildLock({ holder: 'tests' });

  const changedSinceBuild = readsDist && findChangedSinceBuild();
  if (changedSinceBuild) {
    print.boldWarn(`⚠ ${changedSinceBuild} changed after the last successful build: these tests run against the old build in dist/. Rebuild ("npm run build"), or use "npm run testin-nutin".\n`);
  }

  if (verboseEnabled) print.head('Test suites:');

  if (measureCoverage) await startCoverage();

  // Started first, so that the workers load jsdom while the files below are imported.
  const isolated = startIsolatedFiles(isolatedFiles, {
    coverageDirs: measureCoverage ? coverageDirs : null,
    loadTimeout: isolateLoadTimeout,
    // An isolated src/app file's worker imports them too; a framework or tools one doesn't.
    setupFilesOf: (file) => setupFilesFor(file, setupPaths),
  });

  // One DOM for importing every file (module-level code may use it); each suite
  // then runs in a fresh one (see executeQueue).
  let loadFailures = 0;
  const reportLoadFailure = (file, trace) => {
    loadFailures++;
    print.boldError(`✗ ${file} failed to load:`);
    print.grayError(trace);
  };
  setupJsdom();
  let setupHooks;
  try {
    // Before the test files: their module-level code may rely on it.
    setupHooks = await loadSetupFiles(setupPaths);
  } catch (error) {
    // Every app test would run without its setup.
    print.boldError(`✗ A testinNutin.setup file (${setupPaths.join(', ')}) failed to load:`);
    print.grayError(formatError(error));
    process.exit(1);
  }
  for (const file of inProcessFiles) {
    try {
      await loadTestFile(file);
    } catch (error) {
      reportLoadFailure(file, formatError(error));
    }
  }
  teardownJsdom();

  const isolatedLoads = await isolated.loaded;
  isolatedLoads
    .filter(({ loadError }) => loadError)
    .forEach(({ file, loadError }) => reportLoadFailure(file, loadError));

  // A .only anywhere in the run skips every test not marked .only.
  const onlyActive = hasOnlyTests() || isolatedLoads.some(({ hasOnly }) => hasOnly);
  // The workers run their tests while the in-process ones run.
  const isolatedRuns = isolated.run(onlyActive);
  const testResults = await runQueuedTests({ onlyActive, extraRuns: isolatedRuns, setupHooks });

  if (loadFailures > 0) {
    print.boldError(`✗ ${loadFailures} test file(s) failed to load — see errors above.\n`);
  }
  if (testResults.failed > 0 || loadFailures > 0) process.exitCode = 1;

  if (measureCoverage) {
    await runCoverage(testResults, (await isolatedRuns).flatMap(run => run.coverage));
  } else if (coverageEnabled) {
    print.warn('\nCoverage skipped: no test of src/core or src/app ran (testinNutin.includeFramework / includeApp), so it would measure nothing.');
  }
}

runTests().catch((err) => {
  print.boldError(`Unexpected error: ${err.message}`);
  print.grayError(err.stack);
  process.exitCode = 1;
});
