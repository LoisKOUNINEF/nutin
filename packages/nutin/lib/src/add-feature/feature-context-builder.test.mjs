import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { FeatureContextBuilder } from './feature-context-builder.mjs';

const meta = (packageManager) => ({
  version: '3.3.0', packageManager, lang: 'ts', type: 'webapp', extension: false,
  features: { docker: false, markdown: false },
});

test('buildContext: the meta\'s package manager wins over the lock file, which is the fallback', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'nutin-feature-context-'));
  try {
    await fs.writeFile(path.join(tmp, 'package.json'), JSON.stringify({ name: 'app' }));
    await fs.writeFile(path.join(tmp, 'yarn.lock'), '');
    const builder = new FeatureContextBuilder();

    await fs.writeFile(path.join(tmp, '.nutin-meta.json'), JSON.stringify(meta('pnpm')));
    const fromMeta = await builder.buildContext(tmp, { key: 'docker' });
    assert.equal(fromMeta.packageManager, 'pnpm');
    assert.equal(fromMeta.ciCommand, 'pnpm install --frozen-lockfile');

    await fs.writeFile(path.join(tmp, '.nutin-meta.json'), JSON.stringify(meta('not-a-package-manager')));
    assert.equal((await builder.buildContext(tmp, { key: 'docker' })).packageManager, 'yarn');
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});
