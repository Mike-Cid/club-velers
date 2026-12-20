import "server-only";
import { desc } from "drizzle-orm";
import { windReading } from "@/db/schema";
import { getDb } from "./db";
import { cardinalFor, type Cardinal } from "./beaufort";
import { fetchStationStats, type StationStats } from "./station";

export type WindAverage = { degrees: number; cardinal: Cardinal; metresPerSecond: number; temperature: number | null };
export type WindAverages = { last3: WindAverage | null; last6: WindAverage | null };

/** The station publishes about every 10 minutes. */
const UPDATE_MS = 10 * 60_000;
/** Time allowed per reading when averaging, so readings from before a gap in the history are left out. */
const SLOT_SECONDS = 11 * 60;
const RETRY_MS = 60_000;
/** Polling a little after the expected update gives the station time to publish it. */
const MARGIN_MS = 30_000;

/** The station's latest update as a row: its 10-minute average wind and the temperature; null without wind. */
function readingFrom(stats: StationStats) {
  const [epoch, metresPerSecond] = stats.wspdavg_current ?? [];
  const degrees = stats.wdiravg_current?.[1];
  if (typeof epoch !== "number" || typeof metresPerSecond !== "number" || typeof degrees !== "number") return null;
  return { epoch, degrees: Math.round(degrees), metresPerSecond, temperature: stats.temp_current?.[1] ?? null };
}

/** Stores the latest update once: the epoch is the key, so repeats are ignored. */
async function recordReading(stats: StationStats) {
  const reading = readingFrom(stats);
  if (!reading) return;
  const db = await getDb();
  await db.insert(windReading).values(reading).onConflictDoNothing();
}

/** Mean speed and temperature, and mean direction as the average of unit vectors (so 350° and 10° give 0°, not 180°). */
function average(readings: { degrees: number; metresPerSecond: number; temperature: number | null }[]): WindAverage | null {
  if (readings.length === 0) return null;
  const radians = readings.map(({ degrees }) => (degrees * Math.PI) / 180);
  const east = radians.reduce((sum, r) => sum + Math.sin(r), 0);
  const north = radians.reduce((sum, r) => sum + Math.cos(r), 0);
  const degrees = (Math.round((Math.atan2(east, north) * 180) / Math.PI) + 360) % 360;
  const mean = (values: number[]) => Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
  // Readings stored before the temperature was recorded have none.
  const temperatures = readings.flatMap(({ temperature }) => (temperature === null ? [] : [temperature]));
  return {
    degrees,
    cardinal: cardinalFor(degrees),
    metresPerSecond: mean(readings.map(({ metresPerSecond }) => metresPerSecond)),
    temperature: temperatures.length ? mean(temperatures) : null,
  };
}

/**
 * Averages of the 3 and 6 most recent readings (about 30 minutes and 1 hour). The station's latest update always
 * counts first, so with little or no history they start from it and grow as readings arrive; a seventh drops the oldest.
 */
export async function loadAverages(stats: StationStats): Promise<WindAverages> {
  const latest = readingFrom(stats);
  let stored: (typeof windReading.$inferSelect)[] = [];
  try {
    const db = await getDb();
    stored = await db.select().from(windReading).orderBy(desc(windReading.epoch)).limit(6);
  } catch (error) {
    console.error("Wind history unavailable", error);
  }
  const readings = latest ? [latest, ...stored.filter(({ epoch }) => epoch !== latest.epoch)] : stored;
  const newest = readings[0]?.epoch ?? 0;
  const recent = (count: number) => readings.slice(0, count).filter(({ epoch }) => epoch > newest - count * SLOT_SECONDS);
  return { last3: average(recent(3)), last6: average(recent(6)) };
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
