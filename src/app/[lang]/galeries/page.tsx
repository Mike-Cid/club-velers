import type { Metadata } from "next";
import { Suspense } from "react";
import { loadPage } from "@/lib/page";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { hasLocale, type Locale } from "@/i18n/config";
import { listGalleries } from "@/lib/galleries";
import { GalleryTile } from "@/components/gallery-tile";
import { ScrollToHash } from "@/components/scroll-to-hash";

export async function generateMetadata({ params }: PageProps<"/[lang]/galeries">): Promise<Metadata> {
  const { lang } = await params;
  return hasLocale(lang) ? { title: (await getDictionary(lang)).galleries.title } : {};
}

async function GalleryIndex({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const t = dict.galleries;
  const all = await listGalleries();
  const years = [...new Set(all.filter((g) => g.category === "year").map((g) => g.year!))];
  const historic = all.filter((g) => g.category === "historiques");
  return (
    <>
      <nav className="sites" aria-label={t.title} style={{ marginBottom: 8 }}>
        {years.map((year) => <a key={year} className="chip" href={`#y${year}`}>{year}</a>)}
        {historic.length > 0 && <a className="chip" href="#historiques">{t.historic}</a>}
      </nav>
      {years.map((year) => (
        <section key={year} id={`y${year}`} className="year-block" aria-labelledby={`h${year}`}>
          <h2 id={`h${year}`}>{year}</h2>
          <div className="event-grid">
            {all.filter((g) => g.year === year && g.category === "year").map((g) => <GalleryTile key={g.id} g={g} lang={lang} t={t} />)}
          </div>
        </section>
      ))}
      {historic.length > 0 && (
        <section id="historiques" className="year-block" aria-labelledby="hh">
          <h2 id="hh">{t.historic}</h2>
          <p style={{ marginBottom: 20 }}>{t.historicIntro}</p>
          <div className="event-grid">
            {historic.map((g) => <GalleryTile key={g.id} g={g} lang={lang} t={t} />)}
          </div>
        </section>
      )}
      {/* Coming back from a gallery (#y2024) lands on its year once the sections exist. */}
      <ScrollToHash />
    </>
  );
}

export default async function GalleriesPage({ params }: PageProps<"/[lang]/galeries">) {
  const { lang, dict } = await loadPage(params);
  return (
    <>
      <div className="sky">
        <div className="wrap page-head">
          <h1 className="page-title">{dict.galleries.title}</h1>
          <p>{dict.galleries.intro}</p>
        </div>
      </div>
      <section className="section">
        <div className="wrap">
          <Suspense fallback={<div className="event-grid" aria-busy="true" />}>
            <GalleryIndex lang={lang} dict={dict} />
          </Suspense>
        </div>
      </section>
    </>
  );
}
