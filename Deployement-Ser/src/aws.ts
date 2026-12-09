import AWS from 'aws-sdk';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';

const s3 = new AWS.S3({ endpoint: process.env.AWS_ENDPOINT });
const bucket = process.env.AWS_S3_BUCKET || 'vercel';

export async function downloadS3Folder(prefix: string, destination: string): Promise<void> {
  let continuationToken: string | undefined;

  do {
    const page = await s3.listObjectsV2({
      Bucket: bucket,
      Prefix: prefix,
      ContinuationToken: continuationToken,
    }).promise();

    for (const { Key } of page.Contents ?? []) {
      if (!Key?.startsWith(prefix) || Key.endsWith('/')) continue;

      const target = path.resolve(destination, Key.slice(prefix.length));
      if (!target.startsWith(`${path.resolve(destination)}${path.sep}`)) {
        throw new Error('Source object is outside the build directory');
      }

      await mkdir(path.dirname(target), { recursive: true });
      await pipeline(s3.getObject({ Bucket: bucket, Key }).createReadStream(), createWriteStream(target));
    }

    continuationToken = page.NextContinuationToken;
  } while (continuationToken);
}

export async function copyFinalDist(directory: string, prefix: string): Promise<number> {
  let uploaded = 0;

  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    const key = `${prefix}${entry.name}`;

    if (entry.isDirectory()) {
      uploaded += await copyFinalDist(filename, `${key}/`);
    } else if (entry.isFile()) {
      await s3.upload({ Bucket: bucket, Key: key, Body: createReadStream(filename) }).promise();
      uploaded++;
    }
  }

  return uploaded;
}
