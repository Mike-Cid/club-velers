import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core";
import type { Locale } from "@/i18n/config";

const timestamp = (name: string) => integer(name, { mode: "timestamp_ms" });

// --- Better Auth core tables -------------------------------------------------

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  image: text("image"),
  // pending: registered, waiting for an admin; member: can upload; admin: can moderate.
  role: text("role", { enum: ["pending", "member", "admin"] }).notNull().default("pending"),
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
});

export const session = sqliteTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
});

export const account = sqliteTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
});

export const verification = sqliteTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
});

// --- Club content ------------------------------------------------------------

/**
 * A gallery. `category` is "year" for season galleries (with `year` set),
 * "historiques" for the historic archive and "tecnica" for building videos.
 */
export const event = sqliteTable(
  "event",
  {
    id: text("id").primaryKey(),
    category: text("category", { enum: ["year", "historiques", "tecnica"] }).notNull(),
    year: integer("year"),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    coverMediaId: text("cover_media_id"),
    /** Who created it from the members area; null for migrated galleries. Members may delete only their own. */
    createdByUserId: text("created_by_user_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").notNull(),
  },
  (t) => [index("event_year_idx").on(t.category, t.year)],
);

/**
 * A photo or video. Files live in R2 under `m/<id>/`:
 * thumb.webp (480w), display.webp (1600w), original.<originalExt>,
 * and video.mp4 (720p) for videos.
 */
export const media = sqliteTable(
  "media",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id").notNull().references(() => event.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["photo", "video"] }).notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    lqip: text("lqip").notNull(),
    originalExt: text("original_ext").notNull(),
    originalBytes: integer("original_bytes").notNull(),
    durationSeconds: integer("duration_seconds"),
    uploaderName: text("uploader_name"),
    uploaderUserId: text("uploader_user_id").references(() => user.id, { onDelete: "set null" }),
    status: text("status", { enum: ["approved", "pending", "hidden"] }).notNull().default("pending"),
    sortKey: text("sort_key").notNull(),
    createdAt: timestamp("created_at").notNull(),
  },
  (t) => [index("media_event_idx").on(t.eventId, t.status, t.sortKey)],
);

/** YouTube clips added from the members area; same review rules as uploads. Migrated clips live in content/youtube.json. */
export const youtubeVideo = sqliteTable(
  "youtube_video",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id").notNull().references(() => event.id, { onDelete: "cascade" }),
    videoId: text("video_id").notNull(),
    uploaderName: text("uploader_name"),
    uploaderUserId: text("uploader_user_id").references(() => user.id, { onDelete: "set null" }),
    status: text("status", { enum: ["approved", "pending", "hidden"] }).notNull().default("pending"),
    createdAt: timestamp("created_at").notNull(),
  },
  (t) => [index("youtube_event_idx").on(t.eventId, t.status)],
);

export const contactMessage = sqliteTable("contact_message", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  subject: text("subject"),
  message: text("message").notNull(),
  read: integer("read", { mode: "boolean" }).notNull().default(false),
  createdAt: timestamp("created_at").notNull(),
});

/** Calendar events, edited by admins in the members area. Titles and details hold one text per locale. */
export const calendarEvent = sqliteTable("calendar_event", {
  id: text("id").primaryKey(),
  /** Year of the calendar the event belongs to (also for events with only a month, or none yet). */
  season: integer("season").notNull(),
  start: text("start"),
  end: text("end"),
  /** 1–12, only when the month is known but not the day. */
  month: integer("month"),
  time: text("time"),
  kind: text("kind", { enum: ["contest", "meeting", "inclusion"] }).notNull(),
  place: text("place"),
  title: text("title", { mode: "json" }).$type<Record<Locale, string>>().notNull(),
  detail: text("detail", { mode: "json" }).$type<Record<Locale, string>>(),
});

/** One row per station update (about every 10 minutes): its own 10-minute average wind and the temperature. */
export const windReading = sqliteTable("wind_reading", {
  /** Unix time (seconds) the station took the reading; repeated polls of the same update are ignored. */
  epoch: integer("epoch").primaryKey(),
  degrees: integer("degrees").notNull(),
  metresPerSecond: real("metres_per_second").notNull(),
  temperature: real("temperature"),
});
