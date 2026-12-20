import { bandForForce, beaufortForce, type Band } from "./beaufort";
import { zoneForDirection } from "./zones";

/** Between Xiprers and the Pedrera, on the Collserola ridge. */
const LATITUDE = 41.41;
const LONGITUDE = 2.115;
/** Flying hours shown each day, like the old Windguru widget (10–20 h, every 2 h). */
const HOURS = [10, 12, 14, 16, 18, 20];

export type ForecastHour = {
  time: string;
  hour: number;
  speed: number;
  gusts: number;
  degrees: number;
  band: Band;
  gustBand: Band;
  zone: string | null;
};
export type ForecastDay = { date: string; hours: ForecastHour[] };

type OpenMeteo = {
  hourly: { time: string[]; wind_speed_10m: number[]; wind_gusts_10m: number[]; wind_direction_10m: number[] };
};

const bandOf = (metresPerSecond: number) => bandForForce(beaufortForce(metresPerSecond));

/**
 * Seven-day hourly wind forecast from Open-Meteo. Fetched by the visitor's browser: the free API limits requests per IP,
 * and the server's IP on Render is shared with other services, so its quota runs out.
 */
export async function fetchForecast(): Promise<ForecastDay[] | null> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: String(LATITUDE),
    longitude: String(LONGITUDE),
    hourly: "wind_speed_10m,wind_gusts_10m,wind_direction_10m",
    wind_speed_unit: "ms",
    timezone: "Europe/Madrid",
    forecast_days: "7",
  }).toString();
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) {
      console.error("Forecast unavailable", response.status, await response.text());
      return null;
    }
    const { hourly } = (await response.json()) as OpenMeteo;
    const days = new Map<string, ForecastHour[]>();
    hourly.time.forEach((time, i) => {
      const hour = Number(time.slice(11, 13));
      if (!HOURS.includes(hour)) return;
      const speed = hourly.wind_speed_10m[i];
      const gusts = hourly.wind_gusts_10m[i];
      const degrees = hourly.wind_direction_10m[i];
      const date = time.slice(0, 10);
      const hours = days.get(date) ?? [];
      hours.push({ time, hour, speed, gusts, degrees, band: bandOf(speed), gustBand: bandOf(gusts), zone: zoneForDirection(degrees) });
      days.set(date, hours);
    });
    return [...days].map(([date, hours]) => ({ date, hours }));
  } catch (error) {
    console.error("Forecast unavailable", error);
    return null;
  }
}
