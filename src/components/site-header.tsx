"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { locales, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { mainNav } from "@/lib/nav";

type Props = { lang: Locale; nav: Dictionary["nav"]; siteName: string; pathname: string };

/** Same page in another language: swap the first path segment. */
const switchLocale = (pathname: string, locale: Locale) => pathname.replace(/^\/[a-z]{2}(?=\/|$)/, `/${locale}`);

function LanguageLinks({ lang, label, pathname }: { lang: Locale; label: string; pathname: string }) {
  return (
    <nav className="lang" aria-label={label}>
      {locales.map((locale) => (
        <Link key={locale} href={switchLocale(pathname, locale)} hrefLang={locale} lang={locale} aria-current={locale === lang ? "true" : undefined}>
          {locale.toUpperCase()}
        </Link>
      ))}
    </nav>
  );
}

/** Reads the current path, so the layout renders it inside <Suspense> with a plain SiteHeader as fallback. */
export function CurrentSiteHeader(props: Omit<Props, "pathname">) {
  return <SiteHeader {...props} pathname={usePathname() ?? `/${props.lang}`} />;
}

export function SiteHeader({ lang, nav, siteName, pathname }: Props) {
  const [open, setOpen] = useState(false);
  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const links = mainNav.map(({ path, key }) => {
    const href = `/${lang}${path}`;
    return { key, href, label: nav[key], current: isCurrent(href) };
  });
  // On mobile the galleries get the header button, so the menu holds the rest plus the members' area.
  const menuLinks = [
    ...links.filter(({ key }) => key !== "galleries"),
    { key: "members", href: `/${lang}/socis`, label: nav.members, current: isCurrent(`/${lang}/socis`) },
  ];

  return (
    <>
      <header className="site-header">
        <Link className="brand" href={`/${lang}`}>
          <img src="/logo-mark.png" alt="" width={74} height={50} />
          <span>{siteName}</span>
        </Link>
        <nav className="main-nav" aria-label={nav.main}>
          {links.map((link) => (
            <Link key={link.href} href={link.href} aria-current={link.current ? "page" : undefined}>
              {link.label}
            </Link>
          ))}
        </nav>
        <LanguageLinks lang={lang} label={nav.language} pathname={pathname} />
        <Link className="btn solid members-btn" href={`/${lang}/socis`}>
          {nav.members}
        </Link>
        <Link className="btn solid gallery-btn" href={`/${lang}/galeries`}>
          {nav.galleries}
        </Link>
        <button
          className="menu-toggle"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? nav.closeMenu : nav.openMenu}
          onClick={() => setOpen(!open)}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </header>
      <div id="mobile-nav" className="mobile-nav" data-open={open}>
        <ul>
          {menuLinks.map((link) => (
            <li key={link.href}>
              <Link href={link.href} aria-current={link.current ? "page" : undefined} onClick={() => setOpen(false)}>
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        <LanguageLinks lang={lang} label={nav.language} pathname={pathname} />
      </div>
    </>
  );
}
