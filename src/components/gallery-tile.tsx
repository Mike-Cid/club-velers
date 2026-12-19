import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { format } from "@/i18n/format";
import { sectionOf, type GallerySummary } from "@/lib/galleries";

function countLabel(g: GallerySummary, t: Dictionary["galleries"]) {
  const parts = [];
  if (g.photos) parts.push(g.photos === 1 ? t.photo : format(t.photos, { n: g.photos }));
  if (g.videos) parts.push(g.videos === 1 ? t.video : format(t.videos, { n: g.videos }));
  return parts.join(" · ");
}

export function GalleryTile({ g, lang, t, showYear = false, large = false }: { g: GallerySummary; lang: Locale; t: Dictionary["galleries"]; showYear?: boolean; large?: boolean }) {
  return (
    <Link className="tile" href={`/${lang}/galeries/${sectionOf(g)}/${g.slug}`} style={g.cover?.lqip ? { backgroundImage: `url(${g.cover.lqip})` } : undefined}>
      {g.cover && <img src={large ? g.cover.display : g.cover.thumb} alt="" loading="lazy" decoding="async" />}
      <span className="label">
        <span>{showYear && g.year ? `${g.title} ${g.year}` : g.title}</span>
        <small>{countLabel(g, t)}</small>
      </span>
    </Link>
  );
}
