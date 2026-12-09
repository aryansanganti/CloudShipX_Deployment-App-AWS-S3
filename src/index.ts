import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import AWS from 'aws-sdk';
import cors from 'cors';
import express from 'express';
import { createClient } from 'redis';
import { simpleGit } from 'simple-git';
import { getAllFiles } from './file.ts';
import { createReadStream } from 'node:fs';

const redis = createClient({ url: process.env.REDIS_URL });
redis.on('error', (error) => console.error('Redis:', error.message));
const s3 = new AWS.S3({ endpoint: process.env.AWS_ENDPOINT });
const bucket = process.env.AWS_S3_BUCKET || 'vercel';
const app = express();
app.use(cors());
app.use(express.json());

app.post('/deploy', async (req, res) => {
  const repoUrl = req.body?.repoUrl;
  if (typeof repoUrl !== 'string' || !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(repoUrl)) {
    res.status(400).json({ error: 'Use an HTTPS GitHub repository URL' });
    return;
  }

  const id = randomUUID();
  const directory = await mkdtemp(path.join(tmpdir(), 'cloudshipx-source-'));
  try {
    await simpleGit().clone(repoUrl, directory, ['--depth', '1']);

    for (const file of getAllFiles(directory)) {
      const relativePath = path.relative(directory, file).split(path.sep).join('/');
      await s3.upload({ Bucket: bucket, Key: `output/${id}/${relativePath}`, Body: createReadStream(file) }).promise();
    }

    await redis.multi().hSet('status', id, 'uploaded').lPush('build-queue', id).exec();
    res.json({ id });
  } catch (error) {
    console.error('Could not queue deployment', error);
    res.status(502).json({ error: 'Could not queue deployment' });
  } finally {
    await rm(directory, { recursive: true, force: true }).catch((error) => {
      console.error(`Could not clean up uploaded source ${id}`, error);
    });
  }
});

app.get('/status', async (req, res) => {
  const id = req.query.id;
  if (typeof id !== 'string') {
    res.status(400).json({ error: 'Provide a deployment ID' });
    return;
  }
  res.json({ status: await redis.hGet('status', id) });
});

async function start(): Promise<void> {
  await redis.connect();
  app.listen(Number(process.env.PORT || 3000), '127.0.0.1');
}

start().catch((error) => {
  console.error('Could not start the upload service', error);
  if (redis.isOpen) redis.destroy();
  process.exitCode = 1;
});
