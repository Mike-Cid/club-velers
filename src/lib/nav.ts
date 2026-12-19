import type { Dictionary } from "@/i18n/dictionaries";

/** Main navigation: path (without locale) and the dictionary key of its label. */
export const mainNav = [
  { path: "/vent", key: "wind" },
  { path: "/calendari", key: "calendar" },
  { path: "/galeries", key: "galleries" },
  { path: "/club", key: "club" },
  { path: "/tecnica", key: "technical" },
  { path: "/contacte", key: "contact" },
] as const satisfies readonly { path: string; key: keyof Dictionary["nav"] }[];

export const social = {
  email: "cvc@clubvelerscollserola.cat",
  instagram: "https://www.instagram.com/clubvelerscollserola/",
  youtube: "https://www.youtube.com/@clubvelerscollserola9684",
  facebook: "https://www.facebook.com/groups/httpswww.clubvelerscollserola.org",
  seatMap: "https://maps.app.goo.gl/WCuPxphwAStHgBA76",
};
