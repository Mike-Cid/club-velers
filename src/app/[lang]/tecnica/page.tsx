import type { Metadata } from "next";
import { Suspense } from "react";
import { loadPage } from "@/lib/page";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { hasLocale, type Locale } from "@/i18n/config";
import { listGalleries } from "@/lib/galleries";
import { GalleryTile } from "@/components/gallery-tile";

export async function generateMetadata({ params }: PageProps<"/[lang]/tecnica">): Promise<Metadata> {
  const { lang } = await params;
  return hasLocale(lang) ? { title: (await getDictionary(lang)).technical.title } : {};
}

async function TechnicalGalleries({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const galleries = await listGalleries({ category: "tecnica" });
  if (galleries.length === 0) return <p>{dict.galleries.emptyYear}</p>;
  return (
    <div className="event-grid">
      {galleries.map((g) => <GalleryTile key={g.id} g={g} lang={lang} t={dict.galleries} />)}
    </div>
  );
}

export default async function TechnicalPage({ params }: PageProps<"/[lang]/tecnica">) {
  const { lang, dict } = await loadPage(params);
  return (
    <>
      <div className="sky">
        <div className="wrap page-head">
          <h1 className="page-title">{dict.technical.title}</h1>
          <p>{dict.technical.intro}</p>
        </div>
      </div>
      <section className="section">
        <div className="wrap">
          <Suspense fallback={<div className="event-grid" aria-busy="true" />}>
            <TechnicalGalleries lang={lang} dict={dict} />
          </Suspense>
        </div>
      </section>
    </>
  );
}
