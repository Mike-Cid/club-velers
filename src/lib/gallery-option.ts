import type { Dictionary } from "@/i18n/dictionaries";

export type GalleryOption = { id: string; title: string; year: number | null; category: "year" | "historiques" | "tecnica" };

/** "2026 · La Molina", or "Històriques · …" for galleries outside the yearly sections. */
export function galleryLabel(g: GalleryOption, galleries: Dictionary["galleries"]) {
  const section = { year: String(g.year), historiques: galleries.historic, tecnica: galleries.technical }[g.category];
  return `${section} · ${g.title}`;
}
