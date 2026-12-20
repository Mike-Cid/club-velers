import type { Metadata } from "next";
import { connection } from "next/server";
import { loadPage } from "@/lib/page";
import { format, getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { hasLocale, type Locale } from "@/i18n/config";
import { calendar } from "@/generated/content";
import type { CalendarEvent } from "@/lib/calendar-types";
import { formatEventDate, isPast, loadEvents, localized, monthOf, publicSeason, todayInBarcelona } from "@/lib/calendar";

/** The public only sees one year's calendar: see publicSeason. */
async function loadSeason() {
  await connection();
  const today = todayInBarcelona();
  const events = await loadEvents();
  const season = publicSeason(events, today);
  return { today, season, events: events.filter((e) => e.season === season) };
}

export async function generateMetadata({ params }: PageProps<"/[lang]/calendari">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const { season } = await loadSeason();
  return { title: format((await getDictionary(lang)).calendar.title, { year: season }) };
}

function EventList({ events, today, lang, t }: { events: CalendarEvent[]; today: string; lang: Locale; t: Dictionary["calendar"] }) {
  const months = [...new Set(events.map(monthOf))];
  return (
    <>
      {months.map((month) => (
        <div key={String(month)} className="year-block">
          <h2>{month === null ? t.toBeDefined : t.monthsLong[month]}</h2>
          <div className="events">
            {events.filter((e) => monthOf(e) === month).map((e) => (
              <div key={e.id} className={`ev${isPast(e, today) ? " past" : ""}`}>
                <time dateTime={e.start ?? undefined}>{formatEventDate(e, t.months, t.monthsLong) || "—"}</time>
                <div>
                  <h3>{localized(e.title, lang)}</h3>
                  <p>{[e.place, e.time && `${e.time} h`].filter(Boolean).join(" · ")}</p>
                  {e.detail && <p>{localized(e.detail, lang)}</p>}
                  <span className="tag">{isPast(e, today) ? `${t.kinds[e.kind]} · ${t.past}` : t.kinds[e.kind]}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

export default async function CalendarPage({ params }: PageProps<"/[lang]/calendari">) {
  const { lang, dict } = await loadPage(params);
  const t = dict.calendar;
  const { today, season, events } = await loadSeason();
  const recurring = calendar.recurring[season] ?? [];
  return (
    <>
      <div className="sky">
        <div className="wrap page-head">
          <h1 className="page-title">{format(t.title, { year: season })}</h1>
          <p>{t.intro}</p>
        </div>
      </div>
      <section className="section">
        <div className="wrap">
          <EventList events={events} today={today} lang={lang} t={t} />
        </div>
      </section>
      {recurring.length > 0 && (
        <section className="section tight band" aria-labelledby="recurring">
          <div className="wrap" style={{ paddingTop: 56 }}>
            <h2 id="recurring" className="section-title">{t.recurringTitle}</h2>
            <ul className="points" style={{ maxWidth: 860 }}>
              {recurring.map((r) => (
                <li key={r.id}><b>{localized(r.title, lang)}</b>{r.detail && localized(r.detail, lang)}</li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
