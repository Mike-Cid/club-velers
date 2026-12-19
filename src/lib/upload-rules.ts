/** Shared by the upload form and the API, so both enforce the same limits. */
export const PHOTO_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "heic", "heif", "gif"];
export const VIDEO_EXTENSIONS = ["mp4", "mov", "m4v", "webm"];
export const MAX_UPLOAD_BYTES = 500 * 1024 * 1024;
export const MAX_FILES_PER_BATCH = 50;

export const extensionOf = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

export function kindOf(name: string): "photo" | "video" | null {
  const ext = extensionOf(name);
  if (PHOTO_EXTENSIONS.includes(ext)) return "photo";
  if (VIDEO_EXTENSIONS.includes(ext)) return "video";
  return null;
}

/** `variantType`: WebP where the browser can encode it, JPEG otherwise (Safari). */
export type SignRequest = { eventId: string; variantType: "image/webp" | "image/jpeg"; files: { name: string; type: string; size: number }[] };
export type SignedFile = { id: string; urls: { thumb: string; display: string; original: string } };
export type CompleteRequest = {
  eventId: string;
  items: { id: string; name: string; width: number; height: number; lqip: string; bytes: number; durationSeconds: number | null; takenAt: string }[];
};
