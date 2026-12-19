import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { connection } from "next/server";
import { event, media, youtubeVideo } from "@/db/schema";
import { getDb } from "./cloudflare";
import { mediaUrl, youtubeThumb } from "./media";
import { youtube } from "@/generated/content";

export type Category = (typeof event.$inferSelect)["category"];

export type GallerySummary = {
  id: string;
  category: Category;
  year: number | null;
  slug: string;
  title: string;
  photos: number;
  videos: number;
  cover: { thumb: string; display: string; lqip: string | null } | null;
};

export type GalleryItem = {
  id: string;
  kind: "photo" | "video";
  width: number;
  height: number;
  lqip: string;
  thumb: string;
  display: string;
  video: string | null;
  original: string;
  uploaderName: string | null;
  /** Members area only: a status tag on the thumbnail and a line in the viewer. */
  badge?: string;
  caption?: string;
};

export const toGalleryItem = (m: typeof media.$inferSelect): GalleryItem => ({
  id: m.id,
  kind: m.kind,
  width: m.width,
  height: m.height,
  lqip: m.lqip,
  thumb: mediaUrl(m.id, "thumb.webp"),
  display: mediaUrl(m.id, "display.webp"),
  // Member uploads are not transcoded, so their videos play from the original file.
  video: m.kind === "video" ? mediaUrl(m.id, m.uploaderUserId ? `original.${m.originalExt}` : "video.mp4") : null,
  original: mediaUrl(m.id, `original.${m.originalExt}`),
  uploaderName: m.uploaderName,
});

/** A YouTube clip in a gallery. `rowId` is set for clips added from the members area, which can be managed. */
export type YoutubeClip = { id: string; rowId: string | null; uploaderName: string | null; badge?: string; caption?: string };

/** Keys ("media:<id>", "youtube:<rowId>") of what a member uploaded to a gallery, for the viewer's actions. */
export async function ownedKeys(eventId: string, userId: string) {
  const db = await getDb();
  const [photos, clips] = await Promise.all([
    db.select({ id: media.id }).from(media).where(and(eq(media.eventId, eventId), eq(media.uploaderUserId, userId))),
    db.select({ id: youtubeVideo.id }).from(youtubeVideo).where(and(eq(youtubeVideo.eventId, eventId), eq(youtubeVideo.uploaderUserId, userId))),
  ]);
  return [...photos.map((p) => `media:${p.id}`), ...clips.map((c) => `youtube:${c.id}`)];
}

/** URL segment for a gallery's section: its year, or the category name. */
export const sectionOf = (g: { category: Category; year: number | null }) =>
  g.category === "year" ? String(g.year) : g.category;

export async function listGalleries(options: { category?: Category; limit?: number } = {}): Promise<GallerySummary[]> {
  await connection();
  const db = await getDb();
  const approved = and(eq(media.eventId, event.id), eq(media.status, "approved"));
  const approvedClip = and(eq(youtubeVideo.eventId, event.id), eq(youtubeVideo.status, "approved"));
  // The chosen cover, or else the first published item (galleries with only videos have no cover set).
  const coverId = sql<string | null>`coalesce(${event.coverMediaId}, (select ${media.id} from ${media} where ${approved} order by ${media.sortKey} limit 1))`;
  const rows = await db
    .select({
      id: event.id,
      category: event.category,
      year: event.year,
      slug: event.slug,
      title: event.title,
      coverMediaId: coverId,
      coverLqip: sql<string | null>`(select ${media.lqip} from ${media} where ${media.id} = ${coverId})`,
      photos: sql<number>`(select count(*) from ${media} where ${approved} and ${media.kind} = 'photo')`,
      videos: sql<number>`(select count(*) from ${media} where ${approved} and ${media.kind} = 'video')`,
      clips: sql<number>`(select count(*) from ${youtubeVideo} where ${approvedClip})`,
      firstClip: sql<string | null>`(select ${youtubeVideo.videoId} from ${youtubeVideo} where ${approvedClip} order by ${youtubeVideo.createdAt} limit 1)`,
    })
    .from(event)
    .where(options.category ? eq(event.category, options.category) : undefined)
    .orderBy(desc(event.year), desc(event.createdAt), asc(event.title))
    .limit(options.limit ?? 1000);

  return rows
    .map(({ coverMediaId, coverLqip, clips, firstClip, ...row }) => {
      const migrated = youtube[row.id] ?? [];
      const clip = migrated[0] ?? firstClip;
      let cover: GallerySummary["cover"] = null;
      if (coverMediaId && coverLqip) {
        cover = { thumb: mediaUrl(coverMediaId, "thumb.webp"), display: mediaUrl(coverMediaId, "display.webp"), lqip: coverLqip };
      } else if (clip) {
        cover = { thumb: youtubeThumb(clip), display: youtubeThumb(clip), lqip: null };
      }
      return { ...row, videos: row.videos + migrated.length + clips, cover };
    })
    .filter((row) => row.photos + row.videos > 0);
}

export async function getGallery(section: string, slug: string) {
  await connection();
  const db = await getDb();
  const year = Number(section);
  const where = Number.isInteger(year)
    ? and(eq(event.category, "year"), eq(event.year, year), eq(event.slug, slug))
    : and(eq(event.category, section as Category), eq(event.slug, slug));
  const found = await db.select().from(event).where(where).get();
  if (!found) return null;

  const rows = await db
    .select()
    .from(media)
    .where(and(eq(media.eventId, found.id), eq(media.status, "approved")))
    .orderBy(asc(media.sortKey));

  const added = await db
    .select()
    .from(youtubeVideo)
    .where(and(eq(youtubeVideo.eventId, found.id), eq(youtubeVideo.status, "approved")))
    .orderBy(asc(youtubeVideo.createdAt));
  const clips: YoutubeClip[] = [
    ...(youtube[found.id] ?? []).map((id) => ({ id, rowId: null, uploaderName: null })),
    ...added.map((row) => ({ id: row.videoId, rowId: row.id, uploaderName: row.uploaderName })),
  ];
  return { event: found, items: rows.map(toGalleryItem), youtube: clips };
}
