"use client";

import { useActionState } from "react";
import { locales, localeNames } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { CalendarEvent } from "@/lib/calendar-types";

type Save = (state: { error: boolean } | null, form: FormData) => Promise<{ error: boolean }>;

/** Admins' form to create a calendar event (no `event`, in `season` by default) or edit one. Catalan is the only required title. */
export function CalendarEventForm({ action, event, season, dict }: { action: Save; event?: CalendarEvent; season?: number; dict: Dictionary }) {
  const t = dict.members;
  const c = dict.calendar;
  const [state, formAction, busy] = useActionState(action, null);
  const id = (name: string) => `${event?.id ?? "new"}-${name}`;

  return (
    <form action={formAction} className="event-form">
      <div className="event-form-row">
        <div className="field">
          <label htmlFor={id("kind")}>{t.calKind}</label>
          <select id={id("kind")} name="kind" defaultValue={event?.kind ?? "meeting"}>
            {Object.entries(c.kinds).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor={id("season")}>{t.calSeason}</label>
          <input id={id("season")} name="season" type="number" min={2000} max={2100} required defaultValue={event?.season ?? season} />
        </div>
        <div className="field">
          <label htmlFor={id("start")}>{t.calStart}</label>
          <input id={id("start")} name="start" type="date" defaultValue={event?.start ?? ""} />
        </div>
        <div className="field">
          <label htmlFor={id("end")}>{t.calEnd}</label>
          <input id={id("end")} name="end" type="date" defaultValue={event?.end ?? ""} />
        </div>
        <div className="field">
          <label htmlFor={id("month")}>{t.calMonth}</label>
          <select id={id("month")} name="month" defaultValue={event?.month ?? ""}>
            <option value="">{c.toBeDefined}</option>
            {c.monthsLong.map((month, i) => <option key={month} value={i + 1}>{month}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor={id("time")}>{t.calTime}</label>
          <input id={id("time")} name="time" type="time" defaultValue={event?.time ?? ""} />
        </div>
        <div className="field">
          <label htmlFor={id("place")}>{t.calPlace}</label>
          <input id={id("place")} name="place" defaultValue={event?.place ?? ""} />
        </div>
      </div>
      {locales.map((lang) => (
        <div key={lang} className="event-form-row">
          <div className="field">
            <label htmlFor={id(`title-${lang}`)}>{t.calTitle} · {localeNames[lang]}</label>
            <input id={id(`title-${lang}`)} name={`title-${lang}`} defaultValue={event?.title[lang] ?? ""} required={lang === "ca"} />
          </div>
          <div className="field">
            <label htmlFor={id(`detail-${lang}`)}>{t.calDetail} · {localeNames[lang]}</label>
            <input id={id(`detail-${lang}`)} name={`detail-${lang}`} defaultValue={event?.detail?.[lang] ?? ""} />
          </div>
        </div>
      ))}
      {state?.error && <p className="notice" data-tone="error" role="alert">{t.calError}</p>}
      <div className="row-actions">
        <button className="btn solid" disabled={busy}>{event ? t.calSave : t.create}</button>
        {state && !state.error && <span role="status">{t.calSaved}</span>}
      </div>
    </form>
  );
}
