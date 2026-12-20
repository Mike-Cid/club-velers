import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { calendarEvent } from "@/db/schema";
import { getDb } from "./db";
import type { CalendarEvent } from "./calendar-types";

/** Month index (0–11) of an event, from its start date or its loose month. */
export function monthOf(e: CalendarEvent) {
  if (e.start) return Number(e.start.slice(5, 7)) - 1;
  return e.month ? e.month - 1 : null;
}

/** True when the event (or its last day) is before `today` (YYYY-MM-DD). */
export const isPast = (e: CalendarEvent, today: string) => {
  const last = e.end ?? e.start;
  return last !== null && last < today;
};

/** "22 mar" or "5–7 juny" or "juliol"; empty when the date is not set. */
export function formatEventDate(e: CalendarEvent, months: string[], monthsLong: string[]) {
  if (!e.start) return e.month ? monthsLong[e.month - 1] : "";
  const [startMonth, startDay] = [Number(e.start.slice(5, 7)), Number(e.start.slice(8, 10))];
  if (!e.end) return `${startDay} ${months[startMonth - 1]}`;
  const [endMonth, endDay] = [Number(e.end.slice(5, 7)), Number(e.end.slice(8, 10))];
  return startMonth === endMonth
    ? `${startDay}–${endDay} ${months[startMonth - 1]}`
    : `${startDay} ${months[startMonth - 1]} – ${endDay} ${months[endMonth - 1]}`;
}

/** Chronological order; events with only a month go to the end of that month, undated ones last in their year. */
export const sortEvents = (events: CalendarEvent[]) => {
  const key = (e: CalendarEvent) => e.start ?? `${e.season}-${String(e.month ?? 12).padStart(2, "0")}-32`;
  return [...events].sort((a, b) => key(a).localeCompare(key(b)));
};

/** Today's date in Barcelona as YYYY-MM-DD. */
export const todayInBarcelona = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());

export const localized = (value: Record<Locale, string>, lang: Locale) => value[lang] || value.ca;

/** Every calendar event of every year, in chronological order; read once per request. */
export const loadEvents = cache(async () => sortEvents(await (await getDb()).select().from(calendarEvent)));

/** The year the public sees: this year's calendar, or the latest earlier one until this year's is uploaded. */
export function publicSeason(events: CalendarEvent[], today: string) {
  const year = Number(today.slice(0, 4));
  const uploaded = events.map((e) => e.season).filter((season) => season <= year);
  return uploaded.length ? Math.max(...uploaded) : year;
}
