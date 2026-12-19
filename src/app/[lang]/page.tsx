import Link from "next/link";
import { Suspense } from "react";
import type { Locale } from "@/i18n/config";
import { format, type Dictionary } from "@/i18n/dictionaries";
import { loadPage } from "@/lib/page";
import { calendar } from "@/generated/content";
import { WindSection } from "@/components/wind-section";
import { WindBulletinSkeleton } from "@/components/wind-bulletin";
import { Season } from "@/components/season";
import { GalleryTile } from "@/components/gallery-tile";
import { listGalleries } from "@/lib/galleries";
import { social } from "@/lib/nav";

async function LatestGalleries({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const galleries = await listGalleries({ category: "year", limit: 5 });
  if (galleries.length === 0) return null;
  return (
    <section className="section tight" aria-labelledby="latest">
      <div className="wrap">
        <div className="section-head">
          <h2 id="latest" className="section-title">{dict.home.latestGalleries}</h2>
          <Link className="btn" href={`/${lang}/galeries`}>{dict.home.allGalleries}</Link>
        </div>
        <div className="mosaic">
          {galleries.map((g, i) => (
            <GalleryTile key={g.id} g={g} lang={lang} t={dict.galleries} showYear large={i === 0} />
          ))}
        </div>
      </div>
    </section>
  );
}

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang, dict } = await loadPage(params);
  const { home } = dict;

  return (
    <>
      <div className="sky">
        <div className="wrap">
          <Suspense fallback={<WindBulletinSkeleton t={dict.wind} />}>
            <WindSection lang={lang} t={dict.wind} moreInfoHref={`/${lang}/vent#forecast`} />
          </Suspense>
        </div>
      </div>

      <section className="section" aria-labelledby="season">
        <div className="wrap">
          <div className="section-head">
            <h2 id="season" className="section-title">{format(home.seasonTitle, { year: calendar.season })}</h2>
            <Link className="btn" href={`/${lang}/calendari`}>{home.fullCalendar}</Link>
          </div>
          <Suspense fallback={<div className="ruler" aria-busy="true" style={{ height: 90 }} />}>
            <Season lang={lang} dict={dict} />
          </Suspense>
        </div>
      </section>

      <Suspense fallback={null}>
        <LatestGalleries lang={lang} dict={dict} />
      </Suspense>

      <section className="section band" aria-labelledby="where">
        <div className="wrap">
          <h2 id="where" className="section-title">{home.whereTitle}</h2>
          <div className="where">
            <figure>
              <div className="photo-frame"><img src="/images/xiprers.webp" alt="" width={800} height={600} loading="lazy" /></div>
              <h3>{home.siteXiprers}</h3>
              <p>{home.siteNote}</p>
            </figure>
            <figure>
              <div className="photo-frame"><img src="/images/pedrera.webp" alt="" width={800} height={600} loading="lazy" /></div>
              <h3>{home.sitePedrera}</h3>
              <p>{home.siteNote}</p>
            </figure>
            <figure>
              <a href={social.seatMap} rel="noopener" aria-hidden="true" tabIndex={-1}>
                <div className="photo-frame"><img src="/images/seu.webp" alt="" width={800} height={600} loading="lazy" /></div>
              </a>
              <h3>{home.seatTitle}</h3>
              <p><a href={social.seatMap} rel="noopener">{home.seatNote}</a></p>
            </figure>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="club">
        <div className="wrap club-grid">
          <div>
            <h2 id="club" className="section-title">{home.clubTitle}</h2>
            <p className="lede">{home.clubLede}</p>
            <p style={{ marginTop: 24 }}><Link className="btn" href={`/${lang}/club`}>{home.moreAboutClub}</Link></p>
          </div>
          <ul className="points">
            {home.clubPoints.map((point) => (
              <li key={point.title}><b>{point.title}</b>{point.text}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section tight" aria-labelledby="contact">
        <div className="wrap">
          <div className="contact-panel">
            <div>
              <h2 id="contact" className="section-title">{home.contactTitle}</h2>
              <p>{dict.contact.intro}</p>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link className="btn solid" href={`/${lang}/contacte`}>{home.contactCta}</Link>
              <a className="btn" href={`mailto:${social.email}`}>{social.email}</a>
            </div>
          </div>
          <div className="members-strip">
            <p><b>{home.membersTitle}.</b> {home.membersText}</p>
            <Link className="btn" href={`/${lang}/socis`}>{home.membersEnter}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
