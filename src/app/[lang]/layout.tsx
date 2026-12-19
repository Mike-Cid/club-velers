import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import { Suspense } from "react";
import { hasLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { loadPage } from "@/lib/page";
import { CurrentSiteHeader, SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { WindThemeSync } from "@/components/wind-theme-sync";
import { themeBootScript } from "@/lib/theme";
import "../globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const { meta } = await getDictionary(lang);
  return {
    title: { default: meta.siteName, template: `%s · ${meta.siteName}` },
    description: meta.description,
    alternates: { languages: Object.fromEntries(locales.map((locale) => [locale, `/${locale}`])) },
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang, dict } = await loadPage(params);

  return (
    <html lang={lang} data-bft="moderat" data-scroll-behavior="smooth" className={archivo.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body>
        <a className="skip" href="#main">{dict.nav.skip}</a>
        <div className="sky">
          <div className="wrap">
            <Suspense fallback={<SiteHeader lang={lang} nav={dict.nav} siteName={dict.meta.siteName} pathname={`/${lang}`} />}>
              <CurrentSiteHeader lang={lang} nav={dict.nav} siteName={dict.meta.siteName} />
            </Suspense>
          </div>
        </div>
        <main id="main">{children}</main>
        <SiteFooter lang={lang} dict={dict} />
        <WindThemeSync />
      </body>
    </html>
  );
}
