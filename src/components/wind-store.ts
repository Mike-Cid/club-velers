"use client";

import { useSyncExternalStore } from "react";
import { THEME_STORAGE_KEY } from "@/lib/theme";
import type { WindReading } from "@/lib/wind";

// One shared poller for every component that shows or reacts to the wind.
const REFRESH_MS = 60_000;

let current: WindReading | null | undefined;
let updatedAt = 0;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function publish(reading: WindReading | null) {
  current = reading;
  updatedAt = Date.now();
  if (reading) {
    try { localStorage.setItem(THEME_STORAGE_KEY, reading.band); } catch {}
  }
  listeners.forEach((listener) => listener());
}

async function refresh() {
  try {
    const response = await fetch("/api/wind");
    publish(response.ok ? ((await response.json()) as WindReading) : null);
  } catch {
    publish(null);
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    // The poller restarts whenever the whole page remounts (a language switch): catch up if the reading is old.
    if (Date.now() - updatedAt >= REFRESH_MS) refresh();
    timer = setInterval(refresh, REFRESH_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) { clearInterval(timer); timer = undefined; }
  };
}

/** Seeds the store with a server-rendered reading so the first paint is real data. */
export function seedWind(reading: WindReading | null) {
  if (current === undefined) publish(reading);
}

export function useWind(initial?: WindReading | null) {
  return useSyncExternalStore(subscribe, () => (current === undefined ? initial : current), () => initial);
}
