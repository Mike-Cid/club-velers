"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { contactMessage, media, user, youtubeVideo } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/cloudflare";

/** Every admin action re-checks the role: server actions are public endpoints. */
async function asAdmin(run: (db: Awaited<ReturnType<typeof getDb>>) => Promise<unknown>) {
  if (!(await requireRole("admin"))) throw new Error("forbidden");
  await run(await getDb());
  refresh();
}

export const approveUser = async (id: string) => asAdmin((db) => db.update(user).set({ role: "member" }).where(eq(user.id, id)));
export const makeAdmin = async (id: string) => asAdmin((db) => db.update(user).set({ role: "admin" }).where(eq(user.id, id)));
export const rejectUser = async (id: string) => asAdmin((db) => db.delete(user).where(eq(user.id, id)));
export const approveMedia = async (id: string) => asAdmin((db) => db.update(media).set({ status: "approved" }).where(eq(media.id, id)));
export const markRead = async (id: string) => asAdmin((db) => db.update(contactMessage).set({ read: true }).where(eq(contactMessage.id, id)));
export const approveYoutube = async (id: string) => asAdmin((db) => db.update(youtubeVideo).set({ status: "approved" }).where(eq(youtubeVideo.id, id)));
