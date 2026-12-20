"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { cardinalFor } from "@/lib/beaufort";
import { fetchForecast, type ForecastDay } from "@/lib/forecast";

const SITE_INITIALS: Record<string, string> = { Xiprers: "X", Pedrera: "P" };

/** Hour-by-hour wind for the coming week, coloured with the same Beaufort bands as the page; loaded in the browser. */
export function ForecastTable({ lang, t }: { lang: Locale; t: Dictionary["wind"] }) {
  const [forecast, setForecast] = useState<ForecastDay[] | null>();
  useEffect(() => {
    fetchForecast().then(setForecast);
  }, []);
  if (forecast === undefined) return <div className="forecast" aria-busy="true" style={{ minHeight: 260 }} />;
  if (!forecast) return <p className="notice">{t.forecastError}</p>;

  // Drop the hours already gone today (Barcelona time), comparing "YYYY-MM-DDTHH" prefixes.
  const now = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid", dateStyle: "short", timeStyle: "short" }).format(new Date());
  const currentHour = now.replace(" ", "T").slice(0, 13);
  const days = forecast
    .map((day) => ({ ...day, hours: day.hours.filter((hour) => hour.time.slice(0, 13) >= currentHour) }))
    .filter((day) => day.hours.length > 0);
  const hours = days.flatMap((day) =>
    day.hours.map((hour, i) => ({
      ...hour,
      className: i === 0 ? "day-start" : undefined,
      cardinal: t.cardinalsShort[cardinalFor(hour.degrees)],
    })),
  );
  const dayName = new Intl.DateTimeFormat(lang, { weekday: "short", day: "numeric", timeZone: "UTC" });
  const number = (value: number) => value.toLocaleString(lang, { maximumFractionDigits: 0 });

  return (
    <>
      <div className="forecast" role="region" aria-labelledby="forecast" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <td />
              {days.map((day) => (
                <th key={day.date} scope="colgroup" colSpan={day.hours.length} className="day-start">
                  {dayName.format(new Date(`${day.date}T12:00:00Z`))}
                </th>
              ))}
            </tr>
            <tr>
              <td />
              {hours.map((hour) => <th key={hour.time} scope="col" className={hour.className}>{hour.hour}h</th>)}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">{t.forecastWind}</th>
              {hours.map((hour) => <td key={hour.time} className={hour.className} data-band={hour.band}>{number(hour.speed)}</td>)}
            </tr>
            <tr>
              <th scope="row">{t.forecastGusts}</th>
              {hours.map((hour) => <td key={hour.time} className={hour.className} data-band={hour.gustBand}>{number(hour.gusts)}</td>)}
            </tr>
            <tr>
              <th scope="row">{t.direction}</th>
              {hours.map((hour) => (
                <td key={hour.time} className={hour.className} title={`${hour.degrees}° ${hour.cardinal}`}>
                  {/* Points downwind, like the arrows pilots know from Windguru. */}
                  <svg className="arrow" viewBox="0 0 24 24" style={{ rotate: `${hour.degrees + 180}deg` }} aria-hidden="true">
                    <path d="M12 3l6 14-6-4-6 4z" fill="currentColor" />
                  </svg>
                  <span className="visually-hidden">{hour.cardinal}</span>
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">{t.forecastFly}</th>
              {hours.map((hour) => (
                <td key={hour.time} className={hour.className}>
                  {hour.zone ? <span className="fly" title={hour.zone}>{SITE_INITIALS[hour.zone]}<span className="visually-hidden">{hour.zone}</span></span> : "·"}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="forecast-note">
        {Object.entries(SITE_INITIALS).map(([site, initial]) => (
          <span key={site} className="legend-item"><span className="fly">{initial}</span> {site}</span>
        ))}
        <span>{t.forecastNote}</span>
      </p>
    </>
  );
}
