"use client";

import { useEffect } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { format } from "@/i18n/format";
import type { WindReading } from "@/lib/wind";
import { seedWind, useWind } from "./wind-store";
import { WindDial } from "./wind-dial";

/** Rows of the bulletin table; their `avg-*` class gives each average the colour of its arrow on the dial. */
const AVERAGES = [
  { key: "last3", label: "averageLast3" },
  { key: "last6", label: "averageLast6" },
] as const;

type Props = { lang: Locale; initial: WindReading | null; now: string; t: Dictionary["wind"] };

function verdictFor(wind: WindReading | null | undefined, t: Dictionary["wind"]) {
  if (!wind) return t.verdictUnknown;
  if (wind.zone) return format(t.verdictFly, { zone: wind.zone });
  return t.verdictNoFly;
}

export function WindBulletin({ lang, initial, now, t }: Props) {
  useEffect(() => seedWind(initial), [initial]);
  const wind = useWind(initial);
  const number = (value: number) => value.toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const date = new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }).format(new Date(now));
  const updated = wind?.minutesAgo ? format(t.updatedAgo, { n: wind.minutesAgo }) : t.updatedNow;
  const verdict = verdictFor(wind, t);
  const direction = wind ? t.cardinals[wind.cardinal] : "";

  return (
    <>
      <div className="masthead">
        <span suppressHydrationWarning>{t.bulletin} · {date}</span>
        <span>{t.source}{wind && ` · ${updated}`}</span>
      </div>
      <div className="bulletin">
        <div aria-live="polite">
          <h1 className="verdict">{verdict}</h1>
          {wind ? (
            <>
              <p className="force-line">
                {format(t.force, { n: wind.force, name: t.beaufort[wind.force] })} · {format(t.from, { dir: direction })}
              </p>
              <table className="obs">
                <thead>
                  <tr><th scope="col">{t.average}</th><th scope="col">{t.speed}</th><th scope="col">{t.direction}</th><th scope="col">{t.temperature}</th></tr>
                </thead>
                <tbody>
                  {AVERAGES.map(({ key, label }) => {
                    const average = wind.averages[key];
                    return (
                      <tr key={key} className={`avg-${key}`}>
                        <th scope="row">{t[label]}</th>
                        <td>{average ? <>{number(average.metresPerSecond)}<small>m/s</small></> : "—"}</td>
                        <td>{average ? <>{average.degrees}°<small>{t.cardinalsShort[average.cardinal]}</small></> : "—"}</td>
                        <td>{average?.temperature == null ? "—" : <>{number(average.temperature)}<small>°C</small></>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          ) : (
            <p className="bulletin-help">{t.unknownHelp}</p>
          )}
        </div>
        <WindDial
          degrees={wind?.degrees ?? null}
          averages={wind?.averages}
          speedLabel={wind ? wind.metresPerSecond.toFixed(1) : "—"} // always a decimal point on the dial, in every language
          label={wind ? format(t.dialLabel, { deg: wind.degrees, ms: number(wind.metresPerSecond) }) : t.verdictUnknown}
          cardinals={t.cardinalsShort}
        />
      </div>
    </>
  );
}

export function WindBulletinSkeleton({ t }: { t: Dictionary["wind"] }) {
  return (
    <>
      <div className="masthead"><span>{t.bulletin}</span><span>{t.source}</span></div>
      <div className="bulletin" aria-busy="true">
        <div>
          <span className="skeleton-line" style={{ height: 120, maxWidth: 560 }} />
          <span className="skeleton-line" style={{ marginTop: 18, maxWidth: 320 }} />
        </div>
        <WindDial degrees={null} speedLabel="—" label={t.bulletin} cardinals={t.cardinalsShort} />
      </div>
    </>
  );
}
