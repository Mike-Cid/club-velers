import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { loadPage } from "@/lib/page";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { hasLocale, type Locale } from "@/i18n/config";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/cloudflare";
import { contactMessage, event, media, user, youtubeVideo } from "@/db/schema";
import { mediaUrl, youtubeThumb } from "@/lib/media";
import { approveMedia, approveUser, approveYoutube, makeAdmin, markRead, rejectUser } from "./actions";
import { deleteMedia, deleteYoutube } from "../actions";

export async function generateMetadata({ params }: PageProps<"/[lang]/socis/admin">): Promise<Metadata> {
  const { lang } = await params;
  return hasLocale(lang) ? { title: (await getDictionary(lang)).members.admin, robots: { index: false } } : {};
}

async function Admin({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  if (!(await requireRole("admin"))) redirect(`/${lang}/socis`);
  const t = dict.members;
  const db = await getDb();
  const [users, pendingMedia, pendingClips, messages] = await Promise.all([
    db.select().from(user).where(eq(user.role, "pending")).orderBy(desc(user.createdAt)),
    db.select({ id: media.id, lqip: media.lqip, kind: media.kind, originalExt: media.originalExt, uploaderName: media.uploaderName, title: event.title, year: event.year })
      .from(media).innerJoin(event, eq(media.eventId, event.id)).where(eq(media.status, "pending")).orderBy(desc(media.createdAt)).limit(200),
    db.select({ id: youtubeVideo.id, videoId: youtubeVideo.videoId, uploaderName: youtubeVideo.uploaderName, title: event.title, year: event.year })
      .from(youtubeVideo).innerJoin(event, eq(youtubeVideo.eventId, event.id)).where(eq(youtubeVideo.status, "pending")).orderBy(desc(youtubeVideo.createdAt)),
    db.select().from(contactMessage).orderBy(desc(contactMessage.createdAt)).limit(50),
  ]);
  const date = new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Madrid" });

  return (
    <>
      <section aria-labelledby="users" className="year-block">
        <h2 id="users">{t.adminUsers}</h2>
        {users.length === 0 ? <p>{t.nothingPending}</p> : (
          <ul className="admin-list">
            {users.map((u) => (
              <li key={u.id}>
                <span><b>{u.name}</b> · {u.email} · {date.format(u.createdAt)}</span>
                <form style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button className="btn solid" formAction={approveUser.bind(null, u.id)}>{t.approve}</button>
                  <button className="btn" formAction={makeAdmin.bind(null, u.id)}>{t.makeAdmin}</button>
                  <button className="btn" formAction={rejectUser.bind(null, u.id)}>{t.reject}</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="pending-media" className="year-block">
        <h2 id="pending-media">{t.adminMedia}</h2>
        {pendingMedia.length === 0 ? <p>{t.nothingPending}</p> : (
          <ul className="admin-media">
            {pendingMedia.map((m) => (
              <li key={m.id}>
                <a href={mediaUrl(m.id, m.kind === "video" ? `original.${m.originalExt}` : "display.webp")} target="_blank" rel="noopener">
                  <img src={mediaUrl(m.id, "thumb.webp")} alt="" style={{ backgroundImage: `url(${m.lqip})` }} loading="lazy" />
                </a>
                <span>{m.title}{m.year ? ` ${m.year}` : ""} · {m.uploaderName}</span>
                <form style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <button className="btn solid" formAction={approveMedia.bind(null, m.id)}>{t.approve}</button>
                  <button className="btn" formAction={deleteMedia.bind(null, m.id)}>{t.reject}</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      {pendingClips.length > 0 && (
        <section aria-labelledby="pending-youtube" className="year-block">
          <h2 id="pending-youtube">{t.adminYoutube}</h2>
          <ul className="admin-media">
            {pendingClips.map((clip) => (
              <li key={clip.id}>
                <a href={`https://www.youtube.com/watch?v=${clip.videoId}`} target="_blank" rel="noopener">
                  <img src={youtubeThumb(clip.videoId)} alt="" loading="lazy" />
                </a>
                <span>{clip.title}{clip.year ? ` ${clip.year}` : ""} · {clip.uploaderName}</span>
                <form style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <button className="btn solid" formAction={approveYoutube.bind(null, clip.id)}>{t.approve}</button>
                  <button className="btn" formAction={deleteYoutube.bind(null, clip.id)}>{t.reject}</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="messages" className="year-block">
        <h2 id="messages">{t.adminMessages}</h2>
        {messages.length === 0 ? <p>{t.nothingPending}</p> : (
          <ul className="admin-list">
            {messages.map((m) => (
              <li key={m.id} style={{ opacity: m.read ? 0.75 : 1 }}>
                <div>
                  <b>{m.subject || "—"}</b> · <a href={`mailto:${m.email}`}>{m.name} &lt;{m.email}&gt;</a> · {date.format(m.createdAt)}
                  <p style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{m.message}</p>
                </div>
                {!m.read && <form><button className="btn" formAction={markRead.bind(null, m.id)}>{t.markRead}</button></form>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default async function AdminPage({ params }: PageProps<"/[lang]/socis/admin">) {
  const { lang, dict } = await loadPage(params);
  return (
    <>
      <div className="sky">
        <div className="wrap page-head">
          <h1 className="page-title">{dict.members.admin}</h1>
        </div>
      </div>
      <section className="section">
        <div className="wrap">
          <Suspense fallback={<span className="skeleton-line" style={{ maxWidth: 420 }} />}>
            <Admin lang={lang} dict={dict} />
          </Suspense>
        </div>
      </section>
    </>
  );
}
