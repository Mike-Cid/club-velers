import type { Locale } from "@/i18n/config";

type Localized = Record<Locale, string>;

export type CalendarEvent = {
  id: string;
  start: string | null;
  end: string | null;
  month?: number | null;
  time: string | null;
  kind: "contest" | "meeting" | "inclusion";
  place: string | null;
  title: Localized;
  detail: Localized | null;
};

/** Season and regular activities; the dated events live in the database (calendar_event). */
export type Calendar = {
  season: number;
  recurring: { id: string; title: Localized; detail: Localized }[];
};
