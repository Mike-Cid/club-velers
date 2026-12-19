import type { Metadata } from "next";
import { Suspense } from "react";
import { loadPage } from "@/lib/page";
import { getDictionary } from "@/i18n/dictionaries";
import { hasLocale } from "@/i18n/config";
import { bands } from "@/lib/beaufort";
import { WindSection } from "@/components/wind-section";
import { WindBulletinSkeleton } from "@/components/wind-bulletin";
import { ForecastTable } from "@/components/forecast-table";

const SWATCHES = { calma: "#8fd0ee", moderat: "#3dbb8c", fresc: "#f3c43a", fort: "#ef7445" } as const;
const WINDY = "https://embed.windy.com/embed.html?type=map&location=coordinates&metricRain=default&metricTemp=default&metricWind=default&zoom=11&overlay=wind&product=ecmwf&level=surface&lat=41.37&lon=2.168";

export async function generateMetadata({ params }: PageProps<"/[lang]/vent">): Promise<Metadata> {
  const { lang } = await params;
  return hasLocale(lang) ? { title: (await getDictionary(lang)).wind.pageTitle } : {};
}

export default async function WindPage({ params }: PageProps<"/[lang]/vent">) {
  const { lang, dict } = await loadPage(params);
  const t = dict.wind;
  return (
    <>
      <div className="sky">
        <div className="wrap">
          <Suspense fallback={<WindBulletinSkeleton t={t} />}>
            <WindSection lang={lang} t={t} moreInfoHref="#forecast" />
          </Suspense>
          <p style={{ paddingBottom: 40, maxWidth: "60ch" }}>{t.pageIntro}</p>
        </div>
      </div>
      <section className="section" aria-labelledby="forecast">
        <div className="wrap">
          <h2 id="forecast" className="section-title">{t.forecastTitle}</h2>
          <Suspense fallback={<div className="forecast" aria-busy="true" style={{ minHeight: 260 }} />}>
            <ForecastTable lang={lang} t={t} />
          </Suspense>
          <p style={{ margin: "40px 0 12px" }}>{t.forecastIntro}</p>
          {/* Only the timeline strip at the bottom takes input: the map itself stays fixed, so the wheel and touch scroll the page. */}
          <div className="embed-timeline-only">
            <iframe className="embed" src={WINDY} title="Windy" loading="lazy" tabIndex={-1} />
          </div>
          <p style={{ marginTop: 16 }}>
            <a href="https://www.windfinder.com/forecast/barceloneta" rel="noopener nofollow">{t.windfinder}</a>
          </p>
        </div>
      </section>
      <section className="section tight" aria-labelledby="colour">
        <div className="wrap">
          <h2 id="colour" className="section-title">{t.colourTitle}</h2>
          <p style={{ marginBottom: 24, maxWidth: "60ch" }}>{t.colourIntro}</p>
          <div className="legend-swatches">
            {bands.map((band) => (
              <div key={band} style={{ background: SWATCHES[band], color: "#08211a" }}>{t.bands[band]}</div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
