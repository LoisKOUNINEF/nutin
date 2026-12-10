# How do I configure testin-nutin?

`testinNutin` block in `nutin.config.js`:

```js
testinNutin: {
    includeFramework: true,  // Test Nutin source - src/core
    includeTools: false,     // Test tools/ (builder, testin-nutin, etc.)
    includeApp: false,       // Include application tests
    isolate: {
      loadTimeout: 30,       // Seconds each isolated file may take to load before it's reported as failed
      files: [],             // Test files (path substrings) that each run in their own worker and jsdom window
    },

    coverage: {
      enabled: false,        // Include coverage in the normal test command
      threshold: 95,         // Fail if any global coverage metric falls below this threshold
      reportUncovered: true, // Generate a report of uncovered lines, functions and branches
    },

    jsdomOptions: {
      runScripts: false,
      resources: false,
      freezeGlobals: false,
      pretendToBeVisual: true,
    },
}
```

`isolate.files` lists test files that need their own module graph, matched like the
runner's file filters (`'views/game/'` matches every test file under it). See
[Custom elements](./HOWDOI_WRITE_A_TEST.md#custom-elements).

`isolate.loadTimeout` is how many seconds each of those files may take to load (default 30).
A file still loading after that, for example on a top-level `await` that never settles while a timer
or a request keeps its worker alive, is stopped and reported as a file that failed to load,
and the rest of the run goes on.

`isolate` can also be the files alone: `isolate: []`. It then uses the default timeout (30s).

## Setup file

If your app's own tests (`includeApp: true`) all need the same setup, put it in one file instead of
repeating it in each test file. Add `setup` to the `testinNutin` block (it isn't there by default):

```js
testinNutin: {
    setup: 'src/app/testing/setup.js', // or an array of files, run in order
    // ...
}
```

```js
// src/app/testing/setup.js
import { installFakeChrome, uninstallFakeChrome } from '#root/tools/testin-nutin/mocks/fake-chrome.js';

// Around every test in src/app.
export function beforeEach() {
  installFakeChrome();
}

export function afterEach() {
  uninstallFakeChrome();
}
```

- Paths are relative to the project root.
- Its top-level code runs once, before the test files are imported, with a jsdom window in place.
  Isolated files (`isolate.files`) run in their own worker, so it runs again in the worker of each
  isolated `src/app` file (not in those of the framework's or the tools' files).
- Each suite gets a new window, so anything that depends on the window goes in `beforeEach`.
- The two exports it reads are `beforeEach` and `afterEach` (sync or async). They run only around
  the tests in `src/app`, never the framework's or the tools' tests. For each test, the order is:
  every setup file's `beforeEach`, in the listed order; the suite's own `beforeEach`; the test;
  the suite's `afterEach`; every setup file's `afterEach`, in reverse order.
- A suite's `beforeAll` and `afterAll` run outside them, as in Jest: `beforeAll` before the first
  test's setup `beforeEach`, `afterAll` after the last test's setup `afterEach`. So a `beforeAll`
  doesn't have what a setup `beforeEach` installs: set that up in the `beforeAll` itself
  (e.g. `installFakeChrome()` there), or in the setup file's top-level code.
- If a `beforeEach` throws, the test fails without running. The `afterEach` hooks still run, but only
  those whose `beforeEach` was reached, the throwing one's included (to undo what it did): when a
  setup `beforeEach` throws, the later setup files' and the suite's own `afterEach` don't run.
  A setup `afterEach` that throws fails as `<test name> (setup afterEach)`.
- A test that needs something else calls the same helper itself, e.g. `installFakeChrome({ url })`,
  which replaces the setup's fake for that test.
- The setup files are loaded only when the run includes an `src/app` test. A setup file that fails
  to load stops the run.

See [How do I run tests?](HOWDOI_RUN_TESTS.md).
