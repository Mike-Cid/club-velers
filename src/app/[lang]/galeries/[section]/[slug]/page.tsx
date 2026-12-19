import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { getGallery, ownedKeys, type Category, type GalleryItem, type YoutubeClip } from "@/lib/galleries";
import { requireRole } from "@/lib/auth";
import { GalleryViewer } from "@/components/gallery-viewer";
import { UploadsGrid } from "@/components/members/uploads-grid";

type Params = PageProps<"/[lang]/galeries/[section]/[slug]">["params"];
type GalleryEvent = { title: string; category: Category; year: number | null };

const fullTitle = (event: GalleryEvent) => (event.year ? `${event.title} ${event.year}` : event.title);

/** Breadcrumb label and back link for the section the gallery belongs to; `index` opens the galleries page on that section. */
function sectionLink(event: GalleryEvent, lang: Locale, t: Dictionary["galleries"]) {
  switch (event.category) {
    case "year": {
      const href = `/${lang}/galeries#y${event.year}`;
      return { label: String(event.year), href, index: href };
    }
    case "historiques": {
      const href = `/${lang}/galeries#historiques`;
      return { label: t.historic, href, index: href };
    }
    case "tecnica":
      return { label: t.technical, href: `/${lang}/tecnica`, index: `/${lang}/galeries` };
  }
}

export async function generateMetadata({ params }: PageProps<"/[lang]/galeries/[section]/[slug]">): Promise<Metadata> {
  const { section, slug } = await params;
  const gallery = await getGallery(section, slug);
  return gallery ? { title: fullTitle(gallery.event) } : {};
}

/**
 * Signed-in members get unpublish buttons on what they uploaded, and admins also get delete.
 * Everyone else sees the plain viewer.
 */
async function ManagedGallery({ eventId, items, youtube, title, dict }: { eventId: string; items: GalleryItem[]; youtube: YoutubeClip[]; title: string; dict: Dictionary }) {
  const user = await requireRole("member", "admin");
  if (!user) return <GalleryViewer items={items} youtube={youtube} title={title} t={dict.viewer} tg={dict.galleries} />;
  const isAdmin = user.role === "admin";
  const unpublishable = isAdmin
    ? [...items.map((item) => `media:${item.id}`), ...youtube.filter((clip) => clip.rowId).map((clip) => `youtube:${clip.rowId}`)]
    : await ownedKeys(eventId, user.id);
  return <UploadsGrid items={items} youtube={youtube} title={title} unpublishable={unpublishable} canDelete={isAdmin} dict={dict} />;
}

/** Section and slug are only known at request time, so everything that reads them sits inside <Suspense>. */
async function Gallery({ params }: { params: Params }) {
  const { lang, section, slug } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const gallery = await getGallery(section, slug);
  if (!gallery) notFound();
  const { event, items, youtube } = gallery;
  const t = dict.galleries;
  const title = fullTitle(event);
  const parent = sectionLink(event, lang, t);

  return (
    <>
      <div className="sky">
        <div className="wrap page-head">
          <p className="crumb">
            <Link href={parent.index}>{t.title}</Link> / <Link href={parent.href}>{parent.label}</Link>
          </p>
          <h1 className="page-title">{event.title}</h1>
        </div>
      </div>
      <section className="section">
        <div className="wrap">
          {items.length + youtube.length === 0 ? (
            <p>{t.empty}</p>
          ) : (
            <Suspense fallback={<GalleryViewer items={items} youtube={youtube} title={title} t={dict.viewer} tg={t} />}>
              <ManagedGallery eventId={event.id} items={items} youtube={youtube} title={title} dict={dict} />
            </Suspense>
          )}
          <p style={{ marginTop: 40 }}><Link className="btn" href={parent.href}>← {t.back}</Link></p>
        </div>
      </section>
    </>
  );
}

export default function GalleryPage({ params }: PageProps<"/[lang]/galeries/[section]/[slug]">) {
  return (
    <Suspense fallback={<div className="sky"><div className="wrap page-head"><span className="skeleton-line" style={{ height: 80, maxWidth: 480 }} /></div></div>}>
      <Gallery params={params} />
    </Suspense>
  );
}
