import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { social } from "@/lib/nav";

export function SiteFooter({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const { footer, nav, legal } = dict;
  return (
    <footer className="wrap site-footer">
      <div>
        <Link className="brand" href={`/${lang}`}>
          <img src="/logo-mark.png" alt="" width={74} height={50} />
          <span>{dict.meta.siteName}</span>
        </Link>
        <p style={{ marginTop: 10 }}>
          {footer.founded}
          <br />
          <a href={`mailto:${social.email}`}>{social.email}</a>
        </p>
      </div>
      <div>
        <h2>{footer.club}</h2>
        <ul>
          <li><Link href={`/${lang}/club`}>{nav.club}</Link></li>
          <li><Link href={`/${lang}/calendari`}>{nav.calendar}</Link></li>
          <li><Link href={`/${lang}/contacte`}>{nav.contact}</Link></li>
        </ul>
      </div>
      <div>
        <h2>{footer.follow}</h2>
        <ul>
          <li><a href={social.instagram} rel="noopener">Instagram</a></li>
          <li><a href={social.youtube} rel="noopener">YouTube</a></li>
          <li><a href={social.facebook} rel="noopener">Facebook</a></li>
        </ul>
      </div>
      <div>
        <h2>{footer.legal}</h2>
        <ul>
          <li><Link href={`/${lang}/legal/privacitat`}>{legal.privacy}</Link></li>
          <li><Link href={`/${lang}/legal/cookies`}>{legal.cookies}</Link></li>
          <li><Link href={`/${lang}/legal/avis-legal`}>{legal.legalNotice}</Link></li>
        </ul>
      </div>
    </footer>
  );
}
