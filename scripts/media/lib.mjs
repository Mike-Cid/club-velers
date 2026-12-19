// Shared paths and helpers for the media scripts.
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '../..');
export const OUT_DIR = path.join(ROOT, 'media-out');
export const MANIFEST_PATH = path.join(OUT_DIR, 'manifest.json');

/** Runs `worker` over `items` with at most `concurrency` calls in flight. */
export async function runPool(items, concurrency, worker) {
  const queue = [...items];
  const runNext = async () => {
    while (queue.length) await worker(queue.shift());
  };
  await Promise.all(Array.from({ length: concurrency }, runNext));
}
