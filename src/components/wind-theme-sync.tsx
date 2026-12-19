"use client";

import { useLayoutEffect } from "react";
import { useWind } from "./wind-store";

/**
 * Keeps the page colour in step with the live wind on every page. A layout effect, so the colour is
 * applied again before paint when a language switch remounts <html> and React resets its attributes.
 */
export function WindThemeSync() {
  const band = useWind()?.band;
  useLayoutEffect(() => {
    if (band) document.documentElement.dataset.bft = band;
  }, [band]);
  return null;
}
