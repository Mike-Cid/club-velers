// Uploads media-out/m/** to Cloudflare R2 (S3 API) as m/<id>/<file>. Resumable: existing keys are skipped.
// Usage: node scripts/media/upload.mjs [--dry-run | --list]
//   --dry-run  check which objects are missing, upload nothing
//   --list     show the bucket's top-level prefixes and object counts, upload nothing
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { AwsClient } from 'aws4fetch';
import { MANIFEST_PATH, OUT_DIR, ROOT, runPool } from './lib.mjs';

const REQUIRED_VARS = ['R2_ACCOUNT_ID', 'R2_BUCKET', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY'];
const CONCURRENCY = 6;
const CACHE_CONTROL = 'public, max-age=31536000, immutable';
const CONTENT_TYPES = {
  webp: 'image/webp',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  mp4: 'video/mp4',
  m4v: 'video/x-m4v',
  mov: 'video/quicktime',
  avi: 'video/x-msvideo',
};

/** Minimal .env parser: KEY=value lines, optional quotes, # comments. */
async function loadEnv(file) {
  const env = {};
  for (const line of (await readFile(file, 'utf8')).split('\n')) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match) env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return env;
}

async function createBucket() {
  const env = await loadEnv(path.join(ROOT, '.env.local'));
  const missing = REQUIRED_VARS.filter((name) => !env[name]);
  if (missing.length) throw new Error(`Missing in .env.local: ${missing.join(', ')}`);
  const client = new AwsClient({
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    service: 's3',
    region: 'auto',
  });
  const baseUrl = `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET}`;
  return { client, baseUrl, name: env.R2_BUCKET };
}

const xmlValues = (xml, tag) => [...xml.matchAll(new RegExp(`<${tag}>([^<]*)</${tag}>`, 'g'))].map((m) => m[1]);

/** --list: counts every object in the bucket, grouped by its first path segment. */
async function listBucket({ client, baseUrl, name }) {
  const prefixes = new Map();
  let total = 0;
  let totalBytes = 0;
  let token = null;
  do {
    const params = new URLSearchParams({ 'list-type': '2', 'max-keys': '1000' });
    if (token) params.set('continuation-token', token);
    const response = await client.fetch(`${baseUrl}?${params}`);
    const xml = await response.text();
    if (!response.ok) throw new Error(`ListObjectsV2 failed: HTTP ${response.status} ${xmlValues(xml, 'Code')[0] ?? ''}`);
    const keys = xmlValues(xml, 'Key');
    const sizes = xmlValues(xml, 'Size').map(Number);
    keys.forEach((key, i) => {
      const size = sizes[i] ?? 0;
      const prefix = key.includes('/') ? `${key.split('/')[0]}/` : '(root)';
      const entry = prefixes.get(prefix) ?? { count: 0, bytes: 0 };
      entry.count++;
      entry.bytes += size;
      prefixes.set(prefix, entry);
      total++;
      totalBytes += size;
    });
    token = xmlValues(xml, 'IsTruncated')[0] === 'true' ? xmlValues(xml, 'NextContinuationToken')[0] : null;
  } while (token);

  console.log(`Bucket "${name}": ${total} objects, ${(totalBytes / 1e6).toFixed(1)} MB`);
  for (const [prefix, { count, bytes }] of [...prefixes].sort()) {
    console.log(`  ${prefix}  ${count} objects, ${(bytes / 1e6).toFixed(1)} MB`);
  }
}

/**
 * "attachment" disposition so the download button works across domains. Non-ASCII names get an
 * ASCII fallback plus the RFC 5987 filename* form, since header values must be ASCII.
 */
function attachmentDisposition(name) {
  const ascii = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]|["\\]/g, '_');
  if (ascii === name) return `attachment; filename="${name}"`;
  const encoded = encodeURIComponent(name).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

/** Headers for m/<id>/<file>; only original.<ext> is served as a download. */
function objectHeaders(key, originalNames) {
  const [, id, fileName] = key.split('/');
  const headers = {
    'Content-Type': CONTENT_TYPES[path.extname(fileName).slice(1).toLowerCase()] ?? 'application/octet-stream',
    'Cache-Control': CACHE_CONTROL,
  };
  if (fileName.startsWith('original.')) {
    const name = originalNames.get(id);
    if (!name) throw new Error('no originalName in manifest.json (re-run process.mjs)');
    headers['Content-Disposition'] = attachmentDisposition(name);
  }
  return headers;
}

async function upload(bucket, dryRun) {
  const mediaDir = path.join(OUT_DIR, 'm');
  const entries = await readdir(mediaDir, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => path.join(entry.parentPath, entry.name))
    .sort();
  console.log(`${files.length} local files${dryRun ? ' (dry run: nothing will be uploaded)' : ''}`);
  const manifest = JSON.parse(await readFile(MANIFEST_PATH, 'utf8'));
  const originalNames = new Map(manifest.map((item) => [item.id, item.originalName]));

  const counts = { uploaded: 0, skipped: 0, failed: 0 };
  let uploadedBytes = 0;
  let checked = 0;
  await runPool(files, CONCURRENCY, async (file) => {
    const key = path.relative(OUT_DIR, file).split(path.sep).join('/');
    const url = `${bucket.baseUrl}/${key}`;
    try {
      const headers = objectHeaders(key, originalNames);
      const head = await bucket.client.fetch(url, { method: 'HEAD' });
      if (head.ok) {
        counts.skipped++;
      } else if (head.status !== 404) {
        throw new Error(`HEAD returned HTTP ${head.status}`);
      } else if (dryRun) {
        counts.uploaded++;
        uploadedBytes += (await stat(file)).size;
      } else {
        const body = await readFile(file);
        const put = await bucket.client.fetch(url, { method: 'PUT', body, headers });
        if (!put.ok) throw new Error(`PUT returned HTTP ${put.status}`);
        counts.uploaded++;
        uploadedBytes += body.length;
      }
    } catch (error) {
      counts.failed++;
      console.log(`FAILED: ${key} (${error.message})`);
    }
    if (++checked % 100 === 0) console.log(`${checked}/${files.length} checked`);
  });

  const verb = dryRun ? 'would upload' : 'uploaded';
  console.log(`Done: ${verb} ${counts.uploaded} (${(uploadedBytes / 1e6).toFixed(1)} MB), skipped ${counts.skipped} existing, ${counts.failed} failed.`);
  if (counts.failed) process.exitCode = 1;
}

const args = new Set(process.argv.slice(2));
const bucket = await createBucket();
if (args.has('--list')) await listBucket(bucket);
else await upload(bucket, args.has('--dry-run'));
