import type { Metadata } from "next";
import { loadPage } from "@/lib/page";
import { getDictionary } from "@/i18n/dictionaries";
import { hasLocale } from "@/i18n/config";
import { pages } from "@/generated/content";

export async function generateMetadata({ params }: PageProps<"/[lang]/club">): Promise<Metadata> {
  const { lang } = await params;
  return hasLocale(lang) ? { title: (await getDictionary(lang)).club.title } : {};
}

export default async function ClubPage({ params }: PageProps<"/[lang]/club">) {
  const { lang, dict } = await loadPage(params);
  const t = dict.club;
  return (
    <>
      <div className="sky">
        <div className="wrap page-head">
          <h1 className="page-title">{t.title}</h1>
          <p className="lede" style={{ fontSize: "clamp(22px, 2.4vw, 32px)" }}>{dict.home.clubLede}</p>
        </div>
      </div>
      <section className="section">
        <div className="wrap two-col">
          <div className="prose" dangerouslySetInnerHTML={{ __html: pages[lang].club }} />
          <div>
            <div className="facts">
              <div><b>1985</b>{t.factsFounded}</div>
              <div><b>134</b>{t.factsMembers}</div>
              <div><b>10+</b>{t.factsContests}</div>
            </div>
            <div className="photo-frame"><img src="/images/club.webp" alt="" width={1200} height={800} loading="lazy" /></div>
          </div>
        </div>
      </section>
    </>
  );
}
