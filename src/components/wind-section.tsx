import { connection } from "next/server";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { fetchWind } from "@/lib/wind";
import { WindBulletin } from "./wind-bulletin";

/** Server part of the bulletin: first reading at request time, then the client keeps it fresh. */
export async function WindSection({ lang, t, moreInfoHref }: { lang: Locale; t: Dictionary["wind"]; moreInfoHref: string }) {
  await connection();
  const reading = await fetchWind();
  return <WindBulletin lang={lang} initial={reading} now={new Date().toISOString()} t={t} moreInfoHref={moreInfoHref} />;
}
