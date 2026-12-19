// Turns every photo and video under imagenes/ into web variants in media-out/m/<id>/
// and writes media-out/manifest.json. Safe to re-run: finished items are not regenerated.
// Usage: node scripts/media/process.mjs
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { access, copyFile, mkdir, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { MANIFEST_PATH, OUT_DIR, ROOT, runPool } from './lib.mjs';

const exec = promisify(execFile);

const INPUT_DIRS = ['imagenes/multimedia', 'imagenes/varios'];
const IGNORED_NAMES = new Set(['.DS_Store', 'index.php']);
const PHOTO_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp']);
const VIDEO_EXTS = new Set(['mp4', 'mov', 'm4v', 'avi']);
const MEDIA_DIR = path.join(OUT_DIR, 'm');
const WORK_DIR = path.join(OUT_DIR, 'tmp');
const PHOTO_CONCURRENCY = 3;
const VIDEO_CONCURRENCY = 2;
const MAX_VIDEO_SHORT_SIDE = 720;
const PROGRESS_EVERY = 25;

// --- Input discovery ---------------------------------------------------------

async function findInputs() {
  const items = [];
  const unsupported = [];
  for (const dir of INPUT_DIRS) {
    const entries = await readdir(path.join(ROOT, dir), { recursive: true, withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || IGNORED_NAMES.has(entry.name)) continue;
      const absPath = path.join(entry.parentPath, entry.name);
      // macOS keeps some names decomposed (NFD); normalize so ids and folders are stable.
      const relPath = path.relative(ROOT, absPath).split(path.sep).join('/').normalize('NFC');
      const ext = path.extname(entry.name).slice(1).toLowerCase();
      if (PHOTO_EXTS.has(ext)) items.push({ absPath, relPath, ext, kind: 'photo' });
      else if (VIDEO_EXTS.has(ext)) items.push({ absPath, relPath, ext, kind: 'video' });
      else unsupported.push(relPath);
    }
  }
  items.sort((a, b) => a.relPath.localeCompare(b.relPath));
  return { items, unsupported };
}

const mediaId = (relPath) => createHash('sha1').update(relPath).digest('hex').slice(0, 16);

/** "Foo_uploaded_by_Lluís_Bullich_Rane_uploaded_by_X" -> "Lluís Bullich Rane". */
function parseUploaderName(baseName) {
  const match = baseName.match(/_uploaded_by_(.+?)(?:_uploaded_by_|$)/);
  return match?.[1].replaceAll('_', ' ').trim() || null;
}

/** Download name: "IMG_1_uploaded_by_Miguel_Cid.JPG" -> "IMG_1.JPG" (full name if nothing is left). */
function originalName(fileName) {
  const { name, ext } = path.posix.parse(fileName);
  const base = name.split('_uploaded_by_')[0];
  return base ? `${base}${ext}` : fileName;
}

// --- Dates for sortKey -------------------------------------------------------

/** Builds "YYYY-MM-DDTHH:MM:SS", or null when the parts are not a plausible date. */
function isoDate(year, month, day, hour = '00', minute = '00', second = '00') {
  const valid = year >= 1990 && year <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= 31;
  return valid ? `${year}-${month}-${day}T${hour}:${minute}:${second}` : null;
}

/** Reads DateTimeOriginal (tag 0x9003 in the Exif sub-IFD) from sharp's raw EXIF buffer. */
function exifCaptureDate(exif) {
  if (!exif) return null;
  try {
    const tiff = exif.subarray(exif.toString('latin1', 0, 6) === 'Exif\0\0' ? 6 : 0);
    const littleEndian = tiff.toString('latin1', 0, 2) === 'II';
    const u16 = (offset) => (littleEndian ? tiff.readUInt16LE(offset) : tiff.readUInt16BE(offset));
    const u32 = (offset) => (littleEndian ? tiff.readUInt32LE(offset) : tiff.readUInt32BE(offset));
    const findEntry = (ifdOffset, tag) => {
      for (let i = 0; i < u16(ifdOffset); i++) {
        const entry = ifdOffset + 2 + i * 12;
        if (u16(entry) === tag) return entry;
      }
      return null;
    };
    const exifIfdEntry = findEntry(u32(4), 0x8769);
    if (exifIfdEntry === null) return null;
    const dateEntry = findEntry(u32(exifIfdEntry + 8), 0x9003);
    if (dateEntry === null) return null;
    const textOffset = u32(dateEntry + 8);
    const text = tiff.toString('latin1', textOffset, textOffset + 19);
    const m = text.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/);
    return m ? isoDate(...m.slice(1)) : null;
  } catch {
    return null; // Malformed EXIF: fall back to the file name.
  }
}

/** ffprobe creation_time ("2024-06-05T18:15:02.000000Z") -> "2024-06-05T18:15:02". */
function videoCaptureDate(creationTime) {
  const m = creationTime?.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);
  return m ? isoDate(...m.slice(1)) : null;
}

/**
 * Finds dates like 20240526_110627, 2023-12-14 or IMG-20151210 in a file name.
 * Uses the last one: leading timestamps are upload prefixes added by the old site,
 * later ones come from the camera's own file name.
 */
function fileNameDate(name) {
  const pattern = /(?<!\d)(\d{4})-?(\d{2})-?(\d{2})(?:[_-](\d{2})(\d{2})(\d{2}))?(?!\d)/g;
  // Missing time groups are undefined, so isoDate's '00' defaults apply.
  const dates = [...name.matchAll(pattern)].map((m) => isoDate(...m.slice(1)));
  return dates.filter(Boolean).at(-1) ?? null;
}

// --- Variants ------------------------------------------------------------------

/** Writes thumb.webp and display.webp from an image file or buffer. */
async function writeImageVariants(input, dir) {
  const image = sharp(input).rotate(); // Applies EXIF orientation; metadata is stripped on output.
  await image.clone().resize({ width: 480, withoutEnlargement: true }).webp({ quality: 60 }).toFile(path.join(dir, 'thumb.webp'));
  await image.clone().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(dir, 'display.webp'));
}

async function probeVideo(file) {
  const { stdout } = await exec('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file]);
  const { streams, format } = JSON.parse(stdout);
  const video = streams.find((s) => s.codec_type === 'video');
  if (!video) throw new Error('no video stream');
  const rotation = Number(video.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? video.tags?.rotate ?? 0);
  const sideways = Math.abs(rotation) % 180 === 90;
  return {
    width: sideways ? video.height : video.width,
    height: sideways ? video.width : video.height,
    duration: Number(format.duration),
    creationTime: format.tags?.creation_time ?? video.tags?.creation_time,
  };
}

/** Even dimensions with the shorter side capped at MAX_VIDEO_SHORT_SIDE (never upscaled). */
function videoTargetSize({ width, height }) {
  const scale = Math.min(1, MAX_VIDEO_SHORT_SIDE / Math.min(width, height));
  const even = (n) => Math.max(2, Math.round((n * scale) / 2) * 2);
  return { width: even(width), height: even(height) };
}

async function writeVideoVariants(item, probe, dir) {
  // ffmpeg applies the rotation side data itself, so frames arrive upright.
  const posterAt = Math.min(1, probe.duration * 0.1);
  const { stdout: poster } = await exec(
    'ffmpeg',
    ['-v', 'error', '-ss', String(posterAt), '-i', item.absPath, '-frames:v', '1', '-c:v', 'png', '-f', 'image2pipe', 'pipe:1'],
    { encoding: 'buffer', maxBuffer: 512 * 1024 * 1024 },
  );
  await writeImageVariants(poster, dir);

  const target = videoTargetSize(probe);
  await exec('ffmpeg', [
    '-v', 'error', '-y', '-i', item.absPath,
    '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1',
    '-vf', `scale=${target.width}:${target.height}`,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart',
    path.join(dir, 'video.mp4'),
  ]);
}

// --- Per item --------------------------------------------------------------------

const exists = (file) => access(file).then(() => true, () => false);

async function processItem(item) {
  const id = mediaId(item.relPath);
  const finalDir = path.join(MEDIA_DIR, id);
  const outputs = ['thumb.webp', 'display.webp', `original.${item.ext}`];
  if (item.kind === 'video') outputs.push('video.mp4');

  const probe = item.kind === 'video' ? await probeVideo(item.absPath) : null;
  const complete = (await Promise.all(outputs.map((name) => exists(path.join(finalDir, name))))).every(Boolean);
  if (!complete) {
    // Build in a work dir and move it into place at the end, so a crash never leaves a half-done item.
    const workDir = path.join(WORK_DIR, id);
    await rm(workDir, { recursive: true, force: true });
    await mkdir(workDir, { recursive: true });
    if (item.kind === 'photo') await writeImageVariants(item.absPath, workDir);
    else await writeVideoVariants(item, probe, workDir);
    await copyFile(item.absPath, path.join(workDir, `original.${item.ext}`), constants.COPYFILE_FICLONE);
    await rm(finalDir, { recursive: true, force: true });
    await rename(workDir, finalDir);
  }

  const display = path.join(finalDir, 'display.webp');
  const { width, height } = await sharp(display).metadata();
  const lqip = await sharp(display).resize({ width: 16 }).webp({ quality: 40 }).toBuffer();
  const captureDate = probe ? videoCaptureDate(probe.creationTime) : exifCaptureDate((await sharp(item.absPath).metadata()).exif);
  const fileName = path.posix.basename(item.relPath);

  return {
    id,
    relPath: item.relPath,
    folder: path.posix.dirname(item.relPath),
    kind: item.kind,
    width,
    height,
    lqip: `data:image/webp;base64,${lqip.toString('base64')}`,
    originalExt: item.ext,
    originalName: originalName(fileName),
    originalBytes: (await stat(item.absPath)).size,
    durationSeconds: probe ? Math.round(probe.duration) : null,
    uploaderName: parseUploaderName(path.posix.parse(fileName).name),
    sortKey: captureDate ?? fileNameDate(fileName) ?? fileName,
    outputs,
  };
}

// --- Main ------------------------------------------------------------------------

async function main() {
  const startedAt = Date.now();
  const { items, unsupported } = await findInputs();
  await rm(WORK_DIR, { recursive: true, force: true });
  await mkdir(MEDIA_DIR, { recursive: true });

  const entries = [];
  const failures = [];
  let done = 0;
  const handle = async (item) => {
    try {
      entries.push(await processItem(item));
    } catch (error) {
      failures.push({ relPath: item.relPath, error: String(error.stderr || error.message).trim() });
    }
    done++;
    if (done % PROGRESS_EVERY === 0 || done === items.length) {
      const seconds = Math.round((Date.now() - startedAt) / 1000);
      console.log(`${done}/${items.length} done, ${failures.length} failed, ${seconds}s`);
    }
  };

  const photos = items.filter((item) => item.kind === 'photo');
  const videos = items.filter((item) => item.kind === 'video');
  console.log(`Found ${photos.length} photos, ${videos.length} videos, ${unsupported.length} unsupported files.`);
  await runPool(photos, PHOTO_CONCURRENCY, handle);
  await runPool(videos, VIDEO_CONCURRENCY, handle);
  await rm(WORK_DIR, { recursive: true, force: true });

  entries.sort((a, b) => a.relPath.localeCompare(b.relPath));
  await writeFile(MANIFEST_PATH, `${JSON.stringify(entries, null, 2)}\n`);
  console.log(`Wrote ${entries.length} entries to ${path.relative(ROOT, MANIFEST_PATH)}.`);
  for (const file of unsupported) console.log(`Unsupported: ${file}`);
  for (const { relPath, error } of failures) console.log(`FAILED: ${relPath}\n  ${error}`);
  if (failures.length) process.exitCode = 1;
}

await main();
