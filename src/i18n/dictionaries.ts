import "server-only";
import type { Locale } from "./config";
import type ca from "./dictionaries/ca.json";

export type Dictionary = typeof ca;

const dictionaries: Record<Locale, () => Promise<Dictionary>> = {
  ca: () => import("./dictionaries/ca.json").then((m) => m.default),
  es: () => import("./dictionaries/es.json").then((m) => m.default),
  en: () => import("./dictionaries/en.json").then((m) => m.default),
  de: () => import("./dictionaries/de.json").then((m) => m.default),
};

export const getDictionary = (locale: Locale) => dictionaries[locale]();

export { format } from "./format";
