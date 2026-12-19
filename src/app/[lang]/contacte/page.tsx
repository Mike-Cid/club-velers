import type { Metadata } from "next";
import { loadPage } from "@/lib/page";
import { getDictionary } from "@/i18n/dictionaries";
import { hasLocale } from "@/i18n/config";
import { social } from "@/lib/nav";
import { ContactForm } from "@/components/contact-form";

export async function generateMetadata({ params }: PageProps<"/[lang]/contacte">): Promise<Metadata> {
  const { lang } = await params;
  return hasLocale(lang) ? { title: (await getDictionary(lang)).contact.title } : {};
}

export default async function ContactPage({ params }: PageProps<"/[lang]/contacte">) {
  const { dict } = await loadPage(params);
  const t = dict.contact;
  return (
    <>
      <div className="sky">
        <div className="wrap page-head">
          <h1 className="page-title">{t.title}</h1>
          <p>{t.intro}</p>
        </div>
      </div>
      <section className="section">
        <div className="wrap two-col">
          <ContactForm t={t} />
          <div>
            <p>{t.direct} <a href={`mailto:${social.email}`}>{social.email}</a></p>
            <ul className="points" style={{ marginTop: 24 }}>
              <li><b>{dict.home.seatTitle}</b><a href={social.seatMap} rel="noopener">{dict.home.seatNote}</a></li>
              <li><b>Instagram</b><a href={social.instagram} rel="noopener">{social.instagram.replace("https://www.", "")}</a></li>
              <li><b>YouTube</b><a href={social.youtube} rel="noopener">{social.youtube.replace("https://www.", "")}</a></li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
