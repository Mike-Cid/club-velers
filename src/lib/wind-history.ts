import "server-only";
import { desc, gt } from "drizzle-orm";
import { windReading } from "@/db/schema";
import { getDb } from "./db";
import { cardinalFor, type Cardinal } from "./beaufort";
import { fetchStationStats, type StationStats } from "./station";

export type WindAverage = { degrees: number; cardinal: Cardinal; metresPerSecond: number };
export type WindAverages = { last3: WindAverage | null; last6: WindAverage | null };

/** The station publishes about every 10 minutes. */
const UPDATE_MS = 10 * 60_000;
/** Time allowed per reading when averaging, so readings from before a gap are left out. */
const SLOT_SECONDS = 11 * 60;
const RETRY_MS = 60_000;
/** Polling a little after the expected update gives the station time to publish it. */
const MARGIN_MS = 30_000;

/** Stores the station's 10-minute average once per update: the epoch is the key, so repeats are ignored. */
async function recordReading(stats: StationStats) {
  const [epoch, metresPerSecond] = stats.wspdavg_current ?? [];
  const degrees = stats.wdiravg_current?.[1];
  if (typeof epoch !== "number" || typeof metresPerSecond !== "number" || typeof degrees !== "number") return;
  const db = await getDb();
  await db.insert(windReading).values({ epoch, degrees: Math.round(degrees), metresPerSecond }).onConflictDoNothing();
}

/** Mean speed, and mean direction as the average of unit vectors (so 350° and 10° give 0°, not 180°). */
function average(readings: { degrees: number; metresPerSecond: number }[]): WindAverage | null {
  if (readings.length === 0) return null;
  const radians = readings.map(({ degrees }) => (degrees * Math.PI) / 180);
  const east = radians.reduce((sum, r) => sum + Math.sin(r), 0);
  const north = radians.reduce((sum, r) => sum + Math.cos(r), 0);
  const degrees = (Math.round((Math.atan2(east, north) * 180) / Math.PI) + 360) % 360;
  const speed = readings.reduce((sum, { metresPerSecond }) => sum + metresPerSecond, 0) / readings.length;
  return { degrees, cardinal: cardinalFor(degrees), metresPerSecond: Math.round(speed * 10) / 10 };
}

/** Averages of the last 3 and 6 stored readings (about 30 minutes and 1 hour); null when there are none. */
export async function loadAverages(): Promise<WindAverages> {
  try {
    const now = Math.floor(Date.now() / 1000);
    const db = await getDb();
    const rows = await db.select().from(windReading)
      .where(gt(windReading.epoch, now - 6 * SLOT_SECONDS))
      .orderBy(desc(windReading.epoch))
      .limit(6);
    const recent = (count: number) => rows.slice(0, count).filter(({ epoch }) => epoch > now - count * SLOT_SECONDS);
    return { last3: average(recent(3)), last6: average(recent(6)) };
  } catch (error) {
    console.error("Wind averages unavailable", error);
    return { last3: null, last6: null };
  }
}

/** Polls the station right after each expected update and stores it; until it appears, retries every minute. */
export function startWindCollector() {
  const tick = async () => {
    let delay = RETRY_MS;
    try {
      const stats = await fetchStationStats();
      if (stats) {
        await recordReading(stats);
        if (stats.last_update) delay = stats.last_update * 1000 + UPDATE_MS + MARGIN_MS - Date.now();
      }
    } catch (error) {
      console.error("Wind collector failed", error);
    }
    setTimeout(tick, Math.min(Math.max(delay, RETRY_MS), UPDATE_MS));
  };
  void tick();
}
