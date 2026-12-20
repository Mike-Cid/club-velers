"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { calendarEvent, contactMessage, media, user, youtubeVideo } from "@/db/schema";
import { locales, type Locale } from "@/i18n/config";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

/** Every admin action re-checks the role: server actions are public endpoints. */
async function asAdmin(run: (db: Awaited<ReturnType<typeof getDb>>) => Promise<unknown>) {
  if (!(await requireRole("admin"))) throw new Error("forbidden");
  await run(await getDb());
  refresh();
}

export const approveUser = async (id: string) => asAdmin((db) => db.update(user).set({ role: "member" }).where(eq(user.id, id)));
export const makeAdmin = async (id: string) => asAdmin((db) => db.update(user).set({ role: "admin" }).where(eq(user.id, id)));
export const approveMedia = async (id: string) => asAdmin((db) => db.update(media).set({ status: "approved" }).where(eq(media.id, id)));
export const markRead = async (id: string) => asAdmin((db) => db.update(contactMessage).set({ read: true }).where(eq(contactMessage.id, id)));
export const approveYoutube = async (id: string) => asAdmin((db) => db.update(youtubeVideo).set({ status: "approved" }).where(eq(youtubeVideo.id, id)));

/** Admins remove any account but their own. What the person uploaded stays, without an owner (ON DELETE SET NULL). */
export async function deleteUser(id: string) {
  const admin = await requireRole("admin");
  if (!admin || admin.id === id) throw new Error("forbidden");
  await (await getDb()).delete(user).where(eq(user.id, id));
  refresh();
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;
const KINDS = ["contest", "meeting", "inclusion"] as const;

/** Reads the event form; null when something required is missing or a date is malformed. */
function parseEvent(form: FormData) {
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const texts = (prefix: string) => Object.fromEntries(locales.map((l) => [l, field(`${prefix}-${l}`)])) as Record<Locale, string>;
  const [start, end, time, month] = [field("start"), field("end"), field("time"), Number(field("month"))];
  // A dated event belongs to its start's year; the year field is for events with only a month, or none yet.
  const season = start ? Number(start.slice(0, 4)) : Number(field("season"));
  const kind = KINDS.find((k) => k === field("kind"));
  const title = texts("title");
  const detail = texts("detail");
  const valid = kind && title.ca && Number.isInteger(season) && season >= 2000 && season <= 2100 && (!start || DATE.test(start)) && (!end || (start && DATE.test(end) && end >= start)) && (!time || TIME.test(time));
  if (!valid) return null;
  return {
    season,
    kind,
    start: start || null,
    end: end && end !== start ? end : null,
    month: !start && month >= 1 && month <= 12 ? month : null,
    time: time || null,
    place: field("place") || null,
    title,
    detail: Object.values(detail).some(Boolean) ? detail : null,
  };
}

/** Creates the event when id is null, otherwise replaces its fields. Returns an error flag for the form. */
export async function saveCalendarEvent(id: string | null, _state: { error: boolean } | null, form: FormData) {
  const values = parseEvent(form);
  if (!values) return { error: true };
  await asAdmin((db) =>
    id ? db.update(calendarEvent).set(values).where(eq(calendarEvent.id, id)) : db.insert(calendarEvent).values({ id: crypto.randomUUID(), ...values }),
  );
  return { error: false };
}

export const deleteCalendarEvent = async (id: string) => asAdmin((db) => db.delete(calendarEvent).where(eq(calendarEvent.id, id)));
