import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { pages } from "@/generated/content";

const DOCS = { privacitat: "privacy", cookies: "cookies", "avis-legal": "legalNotice" } as const;
type Doc = keyof typeof DOCS;
const isDoc = (doc: string): doc is Doc => doc in DOCS;

export function generateStaticParams() {
  return locales.flatMap((lang) => Object.keys(DOCS).map((doc) => ({ lang, doc })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/legal/[doc]">): Promise<Metadata> {
  const { lang, doc } = await params;
  if (!hasLocale(lang) || !isDoc(doc)) return {};
  return { title: (await getDictionary(lang)).legal[DOCS[doc]] };
}

/** Reads which document to show inside <Suspense>, so navigating between legal pages stays instant. */
async function LegalDoc({ params }: { params: PageProps<"/[lang]/legal/[doc]">["params"] }) {
  const { lang, doc } = await params;
  if (!hasLocale(lang) || !isDoc(doc)) notFound();
  const dict = await getDictionary(lang);
  const key = DOCS[doc];
  return (
    <>
      <div className="sky">
        <div className="wrap page-head">
          <h1 className="page-title">{dict.legal[key]}</h1>
        </div>
      </div>
      <section className="section">
        <div className="wrap">
          <div className="prose wide" lang={lang === "es" ? undefined : "es"} dangerouslySetInnerHTML={{ __html: pages[lang][key] }} />
        </div>
      </section>
    </>
  );
}

export default function LegalPage({ params }: PageProps<"/[lang]/legal/[doc]">) {
  return (
    <Suspense fallback={<div className="sky"><div className="wrap page-head"><span className="skeleton-line" style={{ height: 80, maxWidth: 480 }} /></div></div>}>
      <LegalDoc params={params} />
    </Suspense>
  );
}
