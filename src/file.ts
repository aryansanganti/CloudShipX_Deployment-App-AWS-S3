import { readdirSync } from 'node:fs';
import path from 'node:path';

export function getAllFiles(directory: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory() && entry.name !== '.git') {
      files.push(...getAllFiles(filename));
    } else if (entry.isFile()) {
      files.push(filename);
    }
  }
  return files;
}
