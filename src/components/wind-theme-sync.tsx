"use client";

import { useWind } from "./wind-store";

/** Keeps the page colour in step with the live wind on every page. */
export function WindThemeSync() {
  useWind();
  return null;
}
