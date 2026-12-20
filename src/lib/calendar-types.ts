import type { Locale } from "@/i18n/config";

type Localized = Record<Locale, string>;

export type CalendarEvent = {
  id: string;
  season: number;
  start: string | null;
  end: string | null;
  month?: number | null;
  time: string | null;
  kind: "contest" | "meeting" | "inclusion";
  place: string | null;
  title: Localized;
  detail: Localized | null;
};

/** Regular activities of each year's calendar, keyed by year; the dated events live in the database (calendar_event). */
export type Calendar = {
  recurring: Record<string, { id: string; title: Localized; detail: Localized }[]>;
};
