export const locales = ["ca", "es", "en", "de"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ca";

export const localeNames: Record<Locale, string> = {
  ca: "Català",
  es: "Castellano",
  en: "English",
  de: "Deutsch",
};

export const hasLocale = (value: string): value is Locale =>
  (locales as readonly string[]).includes(value);
