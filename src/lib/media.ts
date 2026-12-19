export type MediaFile = "thumb.webp" | "display.webp" | "video.mp4" | `original.${string}`;

export function mediaUrl(mediaId: string, file: MediaFile) {
  return `${process.env.MEDIA_BASE_URL}/m/${mediaId}/${file}`;
}

export function youtubeThumb(videoId: string) {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}
