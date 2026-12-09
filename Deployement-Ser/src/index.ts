import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createClient } from 'redis';
import { copyFinalDist, downloadS3Folder } from './aws.ts';
import { deploy } from './deploy.ts';
import { buildProject } from './utils.ts';

const subscriber = createClient({ url: process.env.REDIS_URL });
const publisher = subscriber.duplicate();
subscriber.on('error', (error) => console.error('Redis queue:', error.message));
publisher.on('error', (error) => console.error('Redis status:', error.message));

async function main(): Promise<void> {
  await Promise.all([subscriber.connect(), publisher.connect()]);

  while (true) {
    const job = await subscriber.brPop('build-queue', 0);
    if (!job) continue;

    const id = job.element;
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
      await publisher.hSet('status', id, 'failed');
      continue;
    }

    let projectDirectory = '';
    try {
      await deploy({
        async download() {
          projectDirectory = await mkdtemp(path.join(tmpdir(), 'cloudshipx-'));
          await downloadS3Folder(`output/${id}/`, projectDirectory);
        },
        build: () => buildProject(projectDirectory),
        async upload() {
          const uploaded = await copyFinalDist(path.join(projectDirectory, 'dist'), `dist/${id}/`);
          if (uploaded === 0) throw new Error('Build produced no files in dist');
        },
        setStatus: (status) => publisher.hSet('status', id, status),
      });
    } catch (error) {
      console.error(`Deployment ${id} failed`, error);
    } finally {
      if (projectDirectory) {
        await rm(projectDirectory, { recursive: true, force: true }).catch((error) => {
          console.error(`Could not clean up deployment ${id}`, error);
        });
      }
    }
  }
}

main().catch((error) => {
  console.error('Deployment worker stopped', error);
  if (subscriber.isOpen) subscriber.destroy();
  if (publisher.isOpen) publisher.destroy();
  process.exitCode = 1;
});
