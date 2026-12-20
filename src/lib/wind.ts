import "server-only";
import { bandForForce, beaufortForce, cardinalFor, type Band, type Cardinal } from "./beaufort";
import { zoneForDirection } from "./zones";
import { fetchStationStats } from "./station";
import { loadAverages, type WindAverages } from "./wind-history";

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
  /** Averages of the last 3 and 6 station updates, shown instead of the instant values in the bulletin table. */
  averages: WindAverages;
};

export async function fetchWind(): Promise<WindReading | null> {
  try {
    const [stats, averages] = await Promise.all([fetchStationStats(), loadAverages()]);
    if (!stats) return null;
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
      averages,
    };
  } catch {
    return null;
  }
}
