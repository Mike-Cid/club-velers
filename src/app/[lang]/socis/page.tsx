import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { asc, desc, eq, isNotNull, sql } from "drizzle-orm";
import { loadPage } from "@/lib/page";
import { format, getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { hasLocale, type Locale } from "@/i18n/config";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { event, media, user as userTable, youtubeVideo } from "@/db/schema";
import { sectionOf, toGalleryItem } from "@/lib/galleries";
import { galleryLabel } from "@/lib/gallery-option";
import { AuthForms, LogoutButton } from "@/components/members/auth-forms";
import { UploadForm } from "@/components/members/upload-form";
import { UploadsGrid } from "@/components/members/uploads-grid";
import { ConfirmButton } from "@/components/members/confirm-button";
import { CalendarEventForm } from "@/components/members/calendar-event-form";
import { formatEventDate, loadEvents, localized, todayInBarcelona } from "@/lib/calendar";
import { deleteGallery } from "./actions";
import { approveUser, deleteCalendarEvent, deleteUser, makeAdmin, saveCalendarEvent } from "./admin/actions";

export async function generateMetadata({ params }: PageProps<"/[lang]/socis">): Promise<Metadata> {
  const { lang } = await params;
  return hasLocale(lang) ? { title: (await getDictionary(lang)).members.title, robots: { index: false } } : {};
}

type Member = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/** Members see their own uploads; admins see everyone's latest ones. Both open them large. */
async function Uploads({ user, dict }: { user: Member; dict: Dictionary }) {
  const t = dict.members;
  const isAdmin = user.role === "admin";
  const db = await getDb();
  const gallery = { id: event.id, title: event.title, year: event.year, category: event.category };
  const [rows, clipRows] = await Promise.all([
    db.select({ media, gallery })
      .from(media)
      .innerJoin(event, eq(media.eventId, event.id))
      .where(isAdmin ? isNotNull(media.uploaderUserId) : eq(media.uploaderUserId, user.id))
      .orderBy(desc(media.createdAt))
      .limit(60),
    db.select({ clip: youtubeVideo, gallery })
      .from(youtubeVideo)
      .innerJoin(event, eq(youtubeVideo.eventId, event.id))
      .where(isAdmin ? undefined : eq(youtubeVideo.uploaderUserId, user.id))
      .orderBy(desc(youtubeVideo.createdAt))
      .limit(30),
  ]);
  if (rows.length + clipRows.length === 0) return null;
  const status = { approved: t.statusApproved, pending: t.statusPending, hidden: t.statusHidden };
  const items = rows.map((row) => ({
    ...toGalleryItem(row.media),
    badge: status[row.media.status],
    caption: galleryLabel(row.gallery, dict.galleries),
  }));
  const youtube = clipRows.map((row) => ({
    id: row.clip.videoId,
    rowId: row.clip.id,
    uploaderName: row.clip.uploaderName,
    badge: status[row.clip.status],
    caption: galleryLabel(row.gallery, dict.galleries),
  }));
  // Anything not already unpublished can be unpublished here: the query only returns the member's own items.
  const unpublishable = [
    ...rows.filter((row) => row.media.status !== "hidden").map((row) => `media:${row.media.id}`),
    ...clipRows.filter((row) => row.clip.status !== "hidden").map((row) => `youtube:${row.clip.id}`),
  ];
  const title = isAdmin ? t.latestUploads : t.myUploads;
  return (
    <section style={{ marginTop: 48 }} aria-labelledby="mine">
      <h2 id="mine" className="section-title">{title}</h2>
      <UploadsGrid items={items} youtube={youtube} title={title} unpublishable={unpublishable} canDelete={isAdmin} dict={dict} />
    </section>
  );
}

/** Every gallery with how many files it holds (pending ones included), for the admins' list. */
async function galleriesWithCounts() {
  return (await getDb())
    .select({
      id: event.id,
      title: event.title,
      year: event.year,
      category: event.category,
      slug: event.slug,
      createdByUserId: event.createdByUserId,
      createdAt: event.createdAt,
      items: sql<number>`(select count(*) from ${media} where ${eq(media.eventId, event.id)}) + (select count(*) from ${youtubeVideo} where ${eq(youtubeVideo.eventId, event.id)})`,
    })
    .from(event)
    // The latest created first (also in the upload picker); migrated galleries share one date, so then by year and title.
    .orderBy(desc(event.createdAt), desc(event.year), asc(event.title));
}

function GalleryList({ lang, dict, user, galleries }: { lang: Locale; dict: Dictionary; user: Member; galleries: Awaited<ReturnType<typeof galleriesWithCounts>> }) {
  const t = dict.members;
  // Same rule as deleteGallery: admins delete anything, members only their own empty galleries.
  const canDelete = (g: (typeof galleries)[number]) => user.role === "admin" || (g.createdByUserId === user.id && g.items === 0);
  return (
    <ul className="admin-list">
      {galleries.map((g) => (
        <li key={g.id}>
          <Link href={`/${lang}/galeries/${sectionOf(g)}/${g.slug}`}>{galleryLabel(g, dict.galleries)}</Link>
          <span className="row-actions">
            {g.items === 1 ? t.fileOne : format(t.files, { n: g.items })}
            {canDelete(g) && <ConfirmButton label={t.delete} confirmLabel={t.confirmDeleteGallery} onConfirm={deleteGallery.bind(null, g.id)} />}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Admins only: every account, new sign-ups (pending) first, then the most recent. */
async function UserTable({ lang, dict, me }: { lang: Locale; dict: Dictionary; me: Member }) {
  const t = dict.members;
  const users = await (await getDb())
    .select({ id: userTable.id, name: userTable.name, email: userTable.email, role: userTable.role, createdAt: userTable.createdAt })
    .from(userTable)
    .orderBy(sql`${userTable.role} = 'pending' DESC`, desc(userTable.createdAt));
  const date = new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeZone: "Europe/Madrid" });
  const roleLabel = { pending: t.rolePending, member: t.roleMember, admin: t.roleAdmin };

  return (
    <>
      <p style={{ marginBottom: 20, maxWidth: "62ch" }}>{t.usersNote}</p>
      <table className="users-table">
        <thead>
          <tr><th scope="col">{t.name}</th><th scope="col">{t.email}</th><th scope="col">{t.status}</th><th scope="col">{t.joined}</th><th scope="col" /></tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td data-label={t.name}><span><b>{u.name}</b>{u.id === me.id && ` ${t.you}`}</span></td>
              <td data-label={t.email}><a href={`mailto:${u.email}`}>{u.email}</a></td>
              <td data-label={t.status}><span className="role-badge" data-role={u.role}>{roleLabel[u.role]}</span></td>
              <td data-label={t.joined}>{date.format(u.createdAt)}</td>
              <td>
                {u.id !== me.id && (
                  <form className="row-actions">
                    {u.role === "pending" && <button className="btn solid" formAction={approveUser.bind(null, u.id)}>{t.approve}</button>}
                    {u.role === "member" && <button className="btn" formAction={makeAdmin.bind(null, u.id)}>{t.makeAdmin}</button>}
                    <ConfirmButton label={t.delete} confirmLabel={t.confirmDeleteUser} onConfirm={deleteUser.bind(null, u.id)} />
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/** Admins only: add an event, or open any of them to edit it. One block per year, the newest open and first. */
async function CalendarAdmin({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const t = dict.members;
  const events = await loadEvents();
  const seasons = [...new Set(events.map((e) => e.season))].sort((a, b) => b - a);
  return (
    <>
      <details className="event-new">
        <summary className="btn">+ {t.calNew}</summary>
        <CalendarEventForm action={saveCalendarEvent.bind(null, null)} season={Number(todayInBarcelona().slice(0, 4))} dict={dict} />
      </details>
      {seasons.map((season, i) => (
        <details key={season} className="year-block season-block" open={i === 0}>
          <summary><h2>{season}</h2></summary>
          <ul className="admin-list">
            {events.filter((e) => e.season === season).map((e) => (
              <li key={e.id}>
                <details className="event-edit">
                  <summary>
                    <b>{formatEventDate(e, dict.calendar.months, dict.calendar.monthsLong) || dict.calendar.toBeDefined}</b> · {localized(e.title, lang)}
                  </summary>
                  <CalendarEventForm action={saveCalendarEvent.bind(null, e.id)} event={e} dict={dict} />
                </details>
                <ConfirmButton label={t.delete} confirmLabel={t.confirmDelete} onConfirm={deleteCalendarEvent.bind(null, e.id)} />
              </li>
            ))}
          </ul>
        </details>
      ))}
    </>
  );
}

// A Map, not an object literal: "?vista=constructor" must not find anything.
const ADMIN_VIEWS = new Set(["users", "calendar"]);
const VIEWS = new Map<string, "galleries" | "users" | "calendar">([["galeries", "galleries"], ["usuaris", "users"], ["calendari", "calendar"]]);

async function Members({ lang, dict, searchParams }: { lang: Locale; dict: Dictionary; searchParams: PageProps<"/[lang]/socis">["searchParams"] }) {
  const t = dict.members;
  const user = await getCurrentUser();
  if (!user) return <AuthForms t={t} />;
  const isAdmin = user.role === "admin";
  const requested = VIEWS.get(String((await searchParams).vista)) ?? "upload";
  const view = ADMIN_VIEWS.has(requested) && !isAdmin ? "upload" : requested;
  const newUsers = isAdmin ? await (await getDb()).$count(userTable, eq(userTable.role, "pending")) : 0;
  const newUsersLabel = newUsers === 1 ? t.newOne : format(t.newMany, { n: newUsers });
  const usersLabel = newUsers === 0 ? t.users : `${t.users} · ${newUsersLabel}`;
  const tabs = [
    { key: "upload", href: `/${lang}/socis`, label: t.uploadTitle },
    { key: "galleries", href: `/${lang}/socis?vista=galeries`, label: dict.galleries.title },
    ...(isAdmin
      ? [
          { key: "users", href: `/${lang}/socis?vista=usuaris`, label: usersLabel },
          { key: "calendar", href: `/${lang}/socis?vista=calendari`, label: dict.nav.calendar },
        ]
      : []),
  ];
  const galleries = user.role === "pending" ? [] : await galleriesWithCounts();
  const latest = galleries.reduce<(typeof galleries)[number] | undefined>(
    (newest, g) => (!newest || g.createdAt > newest.createdAt ? g : newest),
    undefined,
  );

  return (
    <>
      <div className="section-head">
        <h2 className="section-title">{format(t.hello, { name: user.name })}</h2>
        <div className="row-actions">
          {isAdmin && <Link className="btn" href={`/${lang}/socis/admin`}>{t.admin}</Link>}
          <LogoutButton label={t.logout} />
        </div>
      </div>
      {user.role === "pending" ? (
        <p className="notice">{t.pending}</p>
      ) : (
        <>
          <nav className="sites" aria-label={t.title} style={{ marginBottom: 24 }}>
            {tabs.map((tab) => (
              <Link key={tab.key} className="chip" href={tab.href} aria-current={tab.key === view ? "page" : undefined}>{tab.label}</Link>
            ))}
          </nav>
          {view === "users" ? (
            <UserTable lang={lang} dict={dict} me={user} />
          ) : view === "calendar" ? (
            <CalendarAdmin lang={lang} dict={dict} />
          ) : view === "galleries" ? (
            <GalleryList lang={lang} dict={dict} user={user} galleries={galleries} />
          ) : (
            <>
              <p style={{ marginBottom: 20, maxWidth: "62ch" }}>{t.uploadIntro}</p>
              <UploadForm
                galleries={galleries.map(({ id, title, year, category }) => ({ id, title, year, category }))}
                latestId={latest?.id ?? ""}
                isAdmin={isAdmin}
                dict={dict}
              />
              <Uploads user={user} dict={dict} />
            </>
          )}
        </>
      )}
    </>
  );
}

export default async function MembersPage({ params, searchParams }: PageProps<"/[lang]/socis">) {
  const { lang, dict } = await loadPage(params);
  return (
    <>
      <div className="sky">
        <div className="wrap page-head">
          <h1 className="page-title">{dict.members.title}</h1>
        </div>
      </div>
      <section className="section">
        <div className="wrap">
          <Suspense fallback={<span className="skeleton-line" style={{ maxWidth: 420 }} />}>
            <Members lang={lang} dict={dict} searchParams={searchParams} />
          </Suspense>
        </div>
      </section>
    </>
  );
}
