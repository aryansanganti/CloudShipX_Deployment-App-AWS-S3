import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deploy } from './deploy.ts';
import { runCommand } from './utils.ts';

test('reports deployed only after the artifact upload finishes', async () => {
  const events = [];
  await deploy({
    download: async () => { events.push('download'); },
    build: async () => { events.push('build'); },
    upload: async () => {
      await new Promise((resolve) => setImmediate(resolve));
      events.push('upload');
    },
    setStatus: async (status) => { events.push(status); },
  });
  assert.deepEqual(events, ['building', 'download', 'build', 'upload', 'deployed']);
});

test('a failing build exits without uploading or reporting success', async () => {
  const statuses = [];
  await assert.rejects(deploy({
    download: async () => {},
    build: () => runCommand(process.execPath, ['-e', 'process.exit(7)'], process.cwd()),
    upload: async () => { assert.fail('failed build should never upload'); },
    setStatus: async (status) => { statuses.push(status); },
  }), /exit 7/);
  assert.deepEqual(statuses, ['building', 'failed']);
});

test('an upload failure reports failed', async () => {
  const statuses = [];
  await assert.rejects(deploy({
    download: async () => {},
    build: async () => {},
    upload: async () => { throw new Error('storage unavailable'); },
    setStatus: async (status) => { statuses.push(status); },
  }), /storage unavailable/);
  assert.deepEqual(statuses, ['building', 'failed']);
});
