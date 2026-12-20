import Link from "next/link";
import { connection } from "next/server";
import type { Locale } from "@/i18n/config";
import { format, type Dictionary } from "@/i18n/dictionaries";
import type { CalendarEvent } from "@/lib/calendar-types";
import { isPast, loadEvents, localized, publicSeason, todayInBarcelona } from "@/lib/calendar";

const SHOWN = 3;
const DAY = 86_400_000;

/** Share of the season year (0–1) at which a YYYY-MM-DD date falls. */
function yearShare(date: string, season: number) {
  const start = Date.UTC(season, 0, 1);
  return (Date.parse(`${date}T00:00:00Z`) - start) / (Date.UTC(season + 1, 0, 1) - start);
}

/** Big day number and month underneath, as on a wall calendar. */
function dateParts(e: CalendarEvent, t: Dictionary["calendar"]) {
  if (!e.start) return { day: "", month: e.month ? t.monthsLong[e.month - 1] : t.toBeDefined };
  const [startMonth, startDay] = [Number(e.start.slice(5, 7)) - 1, Number(e.start.slice(8, 10))];
  if (!e.end) return { day: String(startDay), month: t.monthsLong[startMonth] };
  const [endMonth, endDay] = [Number(e.end.slice(5, 7)) - 1, Number(e.end.slice(8, 10))];
  return {
    day: `${startDay}–${endDay}`,
    month: startMonth === endMonth ? t.monthsLong[startMonth] : `${t.months[startMonth]} – ${t.months[endMonth]}`,
  };
}

/** Section heading with the season's year; also the loading placeholder's, with this year. */
export function SeasonHead({ lang, dict, year }: { lang: Locale; dict: Dictionary; year: number }) {
  return (
    <div className="section-head">
      <h2 id="season" className="section-title">{format(dict.home.seasonTitle, { year })}</h2>
      <Link className="btn" href={`/${lang}/calendari`}>{dict.home.fullCalendar}</Link>
    </div>
  );
}

/** The public season (see publicSeason) as a ruler (one mark per event, "now" needle) plus the next three events. */
export async function Season({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  await connection();
  const today = todayInBarcelona();
  const t = dict.calendar;
  const all = await loadEvents();
  const season = publicSeason(all, today);
  const dated = all.filter((e) => e.season === season && e.start);
  const upcoming = dated.filter((e) => !isPast(e, today));
  const shown = upcoming.length ? upcoming.slice(0, SHOWN) : dated.slice(-SHOWN);
  const now = today.startsWith(String(season)) ? yearShare(today, season) : null;
  const monthDays = Array.from({ length: 12 }, (_, m) => (Date.UTC(season, m + 1, 1) - Date.UTC(season, m, 1)) / DAY);

  return (
    <>
      <SeasonHead lang={lang} dict={dict} year={season} />
      {/* A visual summary; the same events are listed in text below and on the calendar page. */}
      <div className="ruler" aria-hidden="true">
        <div className="ruler-track">
          {dated.map((e) => {
            const left = yearShare(e.start!, season);
            const right = e.end ? yearShare(e.end, season) + 1 / 365 : left;
            return (
              <span
                key={e.id}
                className={`ruler-event${isPast(e, today) ? " past" : ""}`}
                style={{ left: `${left * 100}%`, width: `calc(${(right - left) * 100}% + 14px)` }}
                title={localized(e.title, lang)}
              />
            );
          })}
          {now !== null && (
            <span className="ruler-now" style={{ ["--at" as string]: now }}>
              <b>{dict.home.now}</b>
            </span>
          )}
        </div>
        <div className="ruler-months" style={{ gridTemplateColumns: monthDays.map((days) => `${days}fr`).join(" ") }}>
          {t.months.map((month) => <span key={month}>{month}</span>)}
        </div>
      </div>

      <h3 className="next-title">{upcoming.length ? dict.home.upcoming : dict.home.recent}</h3>
      <ol className="next-events">
        {shown.map((e) => {
          const { day, month } = dateParts(e, t);
          return (
            <li key={e.id} className={isPast(e, today) ? "past" : undefined}>
              <time dateTime={e.start ?? undefined}>
                {day && <b>{day}</b>}
                <span>{month}</span>
              </time>
              <div>
                <h4>{localized(e.title, lang)}</h4>
                <p>{[e.place, e.time && `${e.time} h`].filter(Boolean).join(" · ")}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="season-note">
        {dict.home.weekly}
        {upcoming.length === 0 && <> {format(t.nextSeason, { year: season + 1 })}</>}
      </p>
    </>
  );
}
