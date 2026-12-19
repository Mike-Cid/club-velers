import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { loadPage } from "@/lib/page";
import { format, getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { hasLocale, type Locale } from "@/i18n/config";
import { calendar } from "@/generated/content";
import { formatEventDate, isPast, localized, monthOf, sortEvents, todayInBarcelona } from "@/lib/calendar";

export async function generateMetadata({ params }: PageProps<"/[lang]/calendari">): Promise<Metadata> {
  const { lang } = await params;
  return hasLocale(lang) ? { title: format((await getDictionary(lang)).calendar.title, { year: calendar.season }) } : {};
}

async function EventList({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  await connection();
  const today = todayInBarcelona();
  const t = dict.calendar;
  const events = sortEvents(calendar.events, calendar.season);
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
  return (
    <>
      <div className="sky">
        <div className="wrap page-head">
          <h1 className="page-title">{format(t.title, { year: calendar.season })}</h1>
          <p>{t.intro}</p>
        </div>
      </div>
      <section className="section">
        <div className="wrap">
          <Suspense fallback={null}>
            <EventList lang={lang} dict={dict} />
          </Suspense>
        </div>
      </section>
      <section className="section tight band" aria-labelledby="recurring">
        <div className="wrap" style={{ paddingTop: 56 }}>
          <h2 id="recurring" className="section-title">{t.recurringTitle}</h2>
          <ul className="points" style={{ maxWidth: 860 }}>
            {calendar.recurring.map((r) => (
              <li key={r.id}><b>{localized(r.title, lang)}</b>{r.detail && localized(r.detail, lang)}</li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
