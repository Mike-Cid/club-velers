export type MediaFile = "thumb.webp" | "display.webp" | "video.mp4" | `original.${string}`;

/** Trailing slashes are dropped: a double slash makes R2 look for a different key. */
const mediaBase = () => (process.env.MEDIA_BASE_URL ?? "").replace(/\/+$/, "");

export function mediaUrl(mediaId: string, file: MediaFile) {
  return `${mediaBase()}/m/${mediaId}/${file}`;
}

export function youtubeThumb(videoId: string) {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}
