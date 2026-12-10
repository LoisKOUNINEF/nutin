import Queue from './queue.js';
import { executeQueue } from './test-queue.js';

// Fake tests run through their own queue, not the run's: the shared window is kept
// (windowPerSuite: false), so this suite's own jsdom stays in place.
function queueOf(tests) {
  const queue = new Queue();
  tests.forEach((test) => queue.enqueue({ file: 'fake.test.js', hooks: {}, ...test }));
  return queue;
}

const run = (tests, onlyActive = false) => executeQueue({ queue: queueOf(tests), onlyActive, windowPerSuite: false });
const statuses = ({ results }) => results.map(({ name, status }) => `${name}:${status}`);

describe('executeQueue', () => {
  it('skips an isSkipped test without running it', async () => {
    const calls = [];
    const outcome = await run([
      { suiteName: 'S', testName: 'a', testFn: () => calls.push('a') },
      { suiteName: 'S', testName: 'b', isSkipped: true },
    ]);
    expect(calls).toEqual(['a']);
    expect(statuses(outcome)).toEqual(['a:passed', 'b:skipped']);
    expect(outcome.results[1].explicit).toBe(true);
    expect([outcome.passed, outcome.skipped, outcome.failed]).toEqual([1, 1, 0]);
  });

  it('runs no hooks for a suite whose tests are all skipped or todo', async () => {
    const calls = [];
    const hooks = {
      beforeAll: () => calls.push('beforeAll'),
      beforeEach: () => calls.push('beforeEach'),
      afterEach: () => calls.push('afterEach'),
      afterAll: () => calls.push('afterAll'),
    };
    const outcome = await run([
      { suiteName: 'S', testName: 'a', isSkipped: true, hooks },
      { suiteName: 'S', testName: 'b', isTodo: true, hooks },
    ]);
    expect(calls).toEqual([]);
    expect([outcome.skipped, outcome.todo]).toEqual([1, 1]);
  });

  it('still runs a suite\'s hooks for its tests after a skipped first one', async () => {
    const calls = [];
    const hooks = {
      beforeAll: () => calls.push('beforeAll'),
      afterAll: () => calls.push('afterAll'),
    };
    await run([
      { suiteName: 'S', testName: 'a', isSkipped: true, hooks },
      { suiteName: 'S', testName: 'b', testFn: () => calls.push('b'), hooks },
    ]);
    expect(calls).toEqual(['beforeAll', 'b', 'afterAll']);
  });

  it('closes the previous suite before the next one when skipped tests sit between them', async () => {
    const calls = [];
    await run([
      { suiteName: 'A', testName: 'a', testFn: () => calls.push('a'), hooks: { afterAll: () => calls.push('A afterAll') } },
      { suiteName: 'B', testName: 'b1', isSkipped: true },
      { suiteName: 'B', testName: 'b2', testFn: () => calls.push('b2'), hooks: { beforeAll: () => calls.push('B beforeAll') } },
    ]);
    expect(calls).toEqual(['a', 'A afterAll', 'B beforeAll', 'b2']);
  });

  it('with onlyActive, runs only the tests marked isOnly and counts the rest as skipped', async () => {
    const calls = [];
    const outcome = await run([
      { suiteName: 'S', testName: 'a', testFn: () => calls.push('a') },
      { suiteName: 'S', testName: 'b', testFn: () => calls.push('b'), isOnly: true },
      { suiteName: 'T', testName: 'c', testFn: () => calls.push('c') },
    ], true);
    expect(calls).toEqual(['b']);
    expect(statuses(outcome)).toEqual(['a:skipped', 'b:passed', 'c:skipped']);
    expect(outcome.results[0].explicit).toBe(false);
    expect([outcome.passed, outcome.skipped]).toEqual([1, 2]);
  });

  it('ignores isOnly when onlyActive is off', async () => {
    const outcome = await run([
      { suiteName: 'S', testName: 'a', testFn: () => {} },
      { suiteName: 'S', testName: 'b', testFn: () => {}, isOnly: true },
    ]);
    expect(outcome.passed).toBe(2);
  });

  it('gives the next suite the loaded document back when windowPerSuite is off', async () => {
    const window = global.window;
    let loadedBody;
    let bodyInSecondSuite;
    await run([
      { suiteName: 'A', testName: 'a', testFn: () => { loadedBody = document.body.innerHTML; document.body.innerHTML = '<p>left over</p>'; } },
      { suiteName: 'B', testName: 'b', testFn: () => { bodyInSecondSuite = document.body.innerHTML; } },
    ]);
    expect(global.window).toBe(window);
    expect(bodyInSecondSuite).toBe(loadedBody);
    expect(bodyInSecondSuite).not.toContain('left over');
  });
});

describe('test globals', () => {
  // The setup files' hooks (testinNutin.setup), around the src/app tests.
  const APP_FILE = 'src/app/a.test.js';
  const runWithSetup = (tests, setupHooks) => executeQueue({ queue: queueOf(tests), windowPerSuite: false, setupHooks });
  const logging = (calls) => [
    { beforeEach: () => calls.push('setup before 1'), afterEach: () => calls.push('setup after 1') },
    {
      beforeEach: async () => { await flushPromises(); calls.push('setup before 2'); },
      afterEach: async () => { await flushPromises(); calls.push('setup after 2'); },
    },
  ];

  it('runs the setup hooks around an src/app test, outside its suite\'s hooks', async () => {
    const calls = [];
    const hooks = { beforeEach: () => calls.push('suite before'), afterEach: () => calls.push('suite after') };
    const outcome = await runWithSetup([
      { suiteName: 'S', testName: 'a', file: APP_FILE, hooks, testFn: () => calls.push('test') },
    ], logging(calls));
    expect(calls).toEqual(['setup before 1', 'setup before 2', 'suite before', 'test', 'suite after', 'setup after 2', 'setup after 1']);
    expect(statuses(outcome)).toEqual(['a:passed']);
  });

  it('runs no setup hook around a framework or tools test', async () => {
    const calls = [];
    await runWithSetup([
      { suiteName: 'S', testName: 'core', file: 'src/core/a.test.js', testFn: () => calls.push('core') },
      { suiteName: 'T', testName: 'tools', file: 'tools/a.test.js', testFn: () => calls.push('tools') },
    ], logging(calls));
    expect(calls).toEqual(['core', 'tools']);
  });

  it('runs no setup hook around a skipped or todo test', async () => {
    const calls = [];
    await runWithSetup([
      { suiteName: 'S', testName: 'a', file: APP_FILE, isSkipped: true },
      { suiteName: 'S', testName: 'b', file: APP_FILE, isTodo: true },
    ], logging(calls));
    expect(calls).toEqual([]);
  });

  it('fails the test without running it when a setup beforeEach throws, and runs only the afterEach hooks it reached', async () => {
    const calls = [];
    const outcome = await runWithSetup([
      {
        suiteName: 'S', testName: 'a', file: APP_FILE, testFn: () => calls.push('test'),
        hooks: { beforeEach: () => calls.push('suite before'), afterEach: () => calls.push('suite after') },
      },
    ], [
      { beforeEach: () => calls.push('setup before 1'), afterEach: () => calls.push('setup after 1') },
      { beforeEach: () => { throw new Error('setup broke'); }, afterEach: () => calls.push('setup after 2') },
      { beforeEach: () => calls.push('setup before 3'), afterEach: () => calls.push('setup after 3') },
    ]);
    // The second file's afterEach undoes what its beforeEach did before throwing; the third file
    // and the suite never set up, so they have nothing to undo.
    expect(calls).toEqual(['setup before 1', 'setup after 2', 'setup after 1']);
    expect(statuses(outcome)).toEqual(['a:failed']);
    expect(outcome.results[0].error).toContain('setup broke');
  });

  it('still runs the suite\'s afterEach when its own beforeEach throws', async () => {
    const calls = [];
    const outcome = await runWithSetup([
      {
        suiteName: 'S', testName: 'a', file: APP_FILE, testFn: () => calls.push('test'),
        hooks: { beforeEach: () => { throw new Error('suite broke'); }, afterEach: () => calls.push('suite after') },
      },
    ], logging(calls));
    expect(calls).toEqual(['setup before 1', 'setup before 2', 'suite after', 'setup after 2', 'setup after 1']);
    expect(statuses(outcome)).toEqual(['a:failed']);
  });

  it('runs a setup file\'s afterEach without a beforeEach, and the suite\'s beforeAll outside the setup hooks', async () => {
    const calls = [];
    await runWithSetup([
      {
        suiteName: 'S', testName: 'a', file: APP_FILE, testFn: () => calls.push('test'),
        hooks: { beforeAll: () => calls.push('suite beforeAll'), afterAll: () => calls.push('suite afterAll') },
      },
    ], [{ afterEach: () => calls.push('setup after') }]);
    expect(calls).toEqual(['suite beforeAll', 'test', 'setup after', 'suite afterAll']);
  });

  it('reports a failing setup afterEach, and still runs the others', async () => {
    const calls = [];
    const outcome = await runWithSetup([
      { suiteName: 'S', testName: 'a', file: APP_FILE, testFn: () => calls.push('test') },
      { suiteName: 'S', testName: 'b', file: APP_FILE, testFn: () => calls.push('test b') },
    ], [
      { afterEach: () => calls.push('setup after') },
      { afterEach: () => { throw new Error('undo broke'); } },
    ]);
    expect(calls).toEqual(['test', 'setup after', 'test b', 'setup after']);
    expect(statuses(outcome)).toEqual(['a:passed', 'a (setup afterEach):failed', 'b:passed', 'b (setup afterEach):failed']);
    expect(outcome.results[1].error).toContain('undo broke');
    expect([outcome.passed, outcome.failed]).toEqual([2, 2]);
  });

  it('test is it, with its skip, only and todo', () => {
    expect(test).toBe(it);
    expect(typeof test.skip).toBe('function');
    expect(typeof test.only).toBe('function');
    expect(typeof test.todo).toBe('function');
    expect(typeof describe.skip).toBe('function');
    expect(typeof describe.only).toBe('function');
  });
});
