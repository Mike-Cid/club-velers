"use client";

import Link from "next/link";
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

type Props = { lang: Locale; initial: WindReading | null; now: string; t: Dictionary["wind"]; moreInfoHref: string };

function verdictFor(wind: WindReading | null | undefined, t: Dictionary["wind"]) {
  if (!wind) return t.verdictUnknown;
  if (wind.zone) return format(t.verdictFly, { zone: wind.zone });
  return t.verdictNoFly;
}

/**
 * Smooth-scrolls to the "#id" part of `href` when that element is on this page; false when it is not.
 * Done by hand because Next.js turns smooth scrolling off while it navigates.
 */
function scrollToTarget(href: string) {
  const id = href.split("#")[1];
  const target = id ? document.getElementById(id) : null;
  if (!target) return false;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  history.replaceState(null, "", `#${id}`);
  return true;
}

export function WindBulletin({ lang, initial, now, t, moreInfoHref }: Props) {
  useEffect(() => seedWind(initial), [initial]);
  // Arriving from the home page link (scroll={false}): glide down to the section instead of jumping.
  useEffect(() => {
    if (window.location.hash && moreInfoHref.endsWith(window.location.hash)) scrollToTarget(moreInfoHref);
  }, [moreInfoHref]);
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
                  {AVERAGES.map(({ key, label }, i) => {
                    const average = wind.averages[key];
                    return (
                      <tr key={key} className={`avg-${key}`}>
                        <th scope="row">{t[label]}</th>
                        <td>{average ? <>{number(average.metresPerSecond)}<small>m/s</small></> : "—"}</td>
                        <td>{average ? <>{average.degrees}°<small>{t.cardinalsShort[average.cardinal]}</small></> : "—"}</td>
                        {i === 0 && (
                          <td className="temp" rowSpan={AVERAGES.length}>
                            {wind.temperature === null ? "—" : <>{number(wind.temperature)}<small>°C</small></>}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="sites">
                {wind.zone && (
                  <span className="chip on">
                    <span className="dot" aria-hidden="true" />
                    {format(t.siteActive, { site: wind.zone })}
                  </span>
                )}
                <Link className="chip" href={moreInfoHref} scroll={false} onClick={(e) => { if (scrollToTarget(moreInfoHref)) e.preventDefault(); }}>
                  {t.moreInfo}
                </Link>
              </div>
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
