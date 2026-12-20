import "server-only";

/** Weathercloud "device stats": each `*_current` value is [unix time, value]; `*avg` values are 10-minute averages. */
export type StationStats = {
  last_update?: number;
  wdir_current?: [number, number];
  wspd_current?: [number, number];
  wdiravg_current?: [number, number];
  wspdavg_current?: [number, number];
  temp_current?: [number, number];
};

/** Latest stats of the Observatori Fabra station; null on an HTTP error, throws on a network error or timeout. */
export async function fetchStationStats(): Promise<StationStats | null> {
  const response = await fetch(process.env.WIND_SOURCE_URL, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: { accept: "application/json", "x-requested-with": "XMLHttpRequest" },
  });
  return response.ok ? ((await response.json()) as StationStats) : null;
}
