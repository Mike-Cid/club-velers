"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { event, media, youtubeVideo } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/cloudflare";
import { deletePrefix } from "@/lib/r2";
import type { GalleryOption } from "@/lib/gallery-option";

type Category = (typeof event.$inferInsert)["category"];
const CATEGORIES: Category[] = ["year", "historiques", "tecnica"];

const slugify = (text: string) =>
  text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * Members create galleries for a year; only admins may pick another section.
 * Returns the gallery (new or already existing) so the upload form can select it, or null when the input is invalid.
 */
export async function createGallery(input: { title: string; year: number; category: Category }): Promise<GalleryOption | null> {
  const user = await requireRole("member", "admin");
  if (!user) throw new Error("forbidden");
  const title = input.title.trim();
  const category = user.role === "admin" ? input.category : "year";
  const year = category === "year" ? input.year : null;
  const slug = slugify(title);
  const validYear = year === null || (Number.isInteger(year) && year >= 1985 && year <= 2100);
  if (!title || !slug || !CATEGORIES.includes(category) || !validYear) return null;
  const id = `${category}-${year ?? "na"}-${slug}`;
  await (await getDb()).insert(event).values({ id, category, year, slug, title, createdByUserId: user.id, createdAt: new Date() }).onConflictDoNothing();
  return { id, title, year, category };
}

type Db = Awaited<ReturnType<typeof getDb>>;

/** A gallery must not keep pointing at a cover that is gone or hidden. */
const dropCover = (db: Db, mediaId: string) => db.update(event).set({ coverMediaId: null }).where(eq(event.coverMediaId, mediaId));

async function removeMedia(db: Db, mediaId: string) {
  await deletePrefix(`m/${mediaId}/`);
  await dropCover(db, mediaId);
  await db.delete(media).where(eq(media.id, mediaId));
}

/** Takes a photo or video off the public galleries. Its uploader or an admin may do it. */
export async function unpublishMedia(mediaId: string) {
  const user = await requireRole("member", "admin");
  if (!user) throw new Error("forbidden");
  const db = await getDb();
  const found = await db.select({ uploaderUserId: media.uploaderUserId }).from(media).where(eq(media.id, mediaId)).get();
  if (!found || (user.role !== "admin" && found.uploaderUserId !== user.id)) throw new Error("forbidden");
  await db.update(media).set({ status: "hidden" }).where(eq(media.id, mediaId));
  await dropCover(db, mediaId);
  refresh();
}

/** Deletes the files and the record for good. Admins only. */
export async function deleteMedia(mediaId: string) {
  if (!(await requireRole("admin"))) throw new Error("forbidden");
  await removeMedia(await getDb(), mediaId);
  refresh();
}

/**
 * Admins may delete any gallery, with everything in it. Members may delete only galleries they
 * created and only while they are empty, because deleting photos is for admins.
 */
export async function deleteGallery(eventId: string) {
  const user = await requireRole("member", "admin");
  if (!user) throw new Error("forbidden");
  const db = await getDb();
  const found = await db.select({ createdByUserId: event.createdByUserId }).from(event).where(eq(event.id, eventId)).get();
  if (!found) return;
  const items = await db.select({ id: media.id }).from(media).where(eq(media.eventId, eventId));
  const clips = await db.select({ id: youtubeVideo.id }).from(youtubeVideo).where(eq(youtubeVideo.eventId, eventId));
  if (user.role !== "admin" && (found.createdByUserId !== user.id || items.length + clips.length > 0)) throw new Error("forbidden");
  for (const item of items) await removeMedia(db, item.id);
  // Explicit rather than trusting ON DELETE CASCADE: the local D1 does not enforce foreign keys.
  await db.delete(youtubeVideo).where(eq(youtubeVideo.eventId, eventId));
  await db.delete(event).where(eq(event.id, eventId));
  refresh();
}

/** The 11-character video id from any usual YouTube link (watch, youtu.be, shorts, embed), or null. */
function youtubeIdOf(link: string) {
  const match = link.trim().match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/);
  return match?.[1] ?? null;
}

/** Adds a YouTube clip to a gallery: published at once for admins, pending review for members. */
export async function addYoutube(eventId: string, link: string): Promise<"added" | "pending" | "invalid"> {
  const user = await requireRole("member", "admin");
  if (!user) throw new Error("forbidden");
  const videoId = youtubeIdOf(link);
  if (!videoId) return "invalid";
  const db = await getDb();
  const gallery = await db.select({ id: event.id }).from(event).where(eq(event.id, eventId)).get();
  if (!gallery) return "invalid";
  const status = user.role === "admin" ? "approved" : "pending";
  await db.insert(youtubeVideo).values({
    id: crypto.randomUUID(),
    eventId,
    videoId,
    uploaderName: user.name,
    uploaderUserId: user.id,
    status,
    createdAt: new Date(),
  });
  refresh();
  return status === "approved" ? "added" : "pending";
}

/** Same rule as photos: whoever added the clip, or an admin, may take it off the gallery. */
export async function unpublishYoutube(rowId: string) {
  const user = await requireRole("member", "admin");
  if (!user) throw new Error("forbidden");
  const db = await getDb();
  const found = await db.select({ uploaderUserId: youtubeVideo.uploaderUserId }).from(youtubeVideo).where(eq(youtubeVideo.id, rowId)).get();
  if (!found || (user.role !== "admin" && found.uploaderUserId !== user.id)) throw new Error("forbidden");
  await db.update(youtubeVideo).set({ status: "hidden" }).where(eq(youtubeVideo.id, rowId));
  refresh();
}

export async function deleteYoutube(rowId: string) {
  if (!(await requireRole("admin"))) throw new Error("forbidden");
  await (await getDb()).delete(youtubeVideo).where(eq(youtubeVideo.id, rowId));
  refresh();
}
