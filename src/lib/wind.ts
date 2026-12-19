import "server-only";
import { bandForForce, beaufortForce, cardinalFor, type Band, type Cardinal } from "./beaufort";

export type WindReading = {
  degrees: number;
  cardinal: Cardinal;
  metresPerSecond: number;
  temperature: number | null;
  minutesAgo: number | null;
  /** Flying site in use right now ("Xiprers", "Pedrera"), or null when nobody flies. */
  zone: string | null;
  force: number;
  band: Band;
};

/** The club's rule: the slope in use depends only on where the wind comes from. */
const ZONES = [
  { name: "Xiprers", from: 200, to: 260 },
  { name: "Pedrera", from: 90, to: 155 },
];

export const zoneForDirection = (degrees: number) =>
  ZONES.find(({ from, to }) => degrees >= from && degrees <= to)?.name ?? null;

/** Weathercloud "device stats": each `*_current` value is [unix time, value]. */
type StationStats = {
  last_update?: number;
  wdir_current?: [number, number];
  wspd_current?: [number, number];
  temp_current?: [number, number];
};

export async function fetchWind(): Promise<WindReading | null> {
  try {
    const response = await fetch(process.env.WIND_SOURCE_URL, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
      headers: { accept: "application/json", "x-requested-with": "XMLHttpRequest" },
    });
    if (!response.ok) return null;
    const stats = (await response.json()) as StationStats;
    const degrees = stats.wdir_current?.[1];
    const speed = stats.wspd_current?.[1];
    if (typeof degrees !== "number" || typeof speed !== "number") return null;

    const force = beaufortForce(speed);
    return {
      degrees: Math.round(degrees),
      cardinal: cardinalFor(degrees),
      metresPerSecond: Math.round(speed * 10) / 10,
      temperature: stats.temp_current?.[1] ?? null,
      minutesAgo: stats.last_update ? Math.max(0, Math.floor((Date.now() / 1000 - stats.last_update) / 60)) : null,
      zone: zoneForDirection(degrees),
      force,
      band: bandForForce(force),
    };
  } catch {
    return null;
  }
}
