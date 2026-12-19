/** Upper wind-speed limit (m/s, exclusive) for Beaufort forces 0–11; above the last is 12. */
const LIMITS = [0.3, 1.6, 3.4, 5.5, 8.0, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7];

export type Band = "calma" | "moderat" | "fresc" | "fort";
export const bands: Band[] = ["calma", "moderat", "fresc", "fort"];

export function beaufortForce(metresPerSecond: number): number {
  const force = LIMITS.findIndex((limit) => metresPerSecond < limit);
  return force === -1 ? 12 : force;
}

/** The site colour band for a Beaufort force. */
export function bandForForce(force: number): Band {
  if (force <= 2) return "calma";
  if (force <= 4) return "moderat";
  if (force === 5) return "fresc";
  return "fort";
}

export type Cardinal = "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW";
const CARDINALS: Cardinal[] = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

export function cardinalFor(degrees: number): Cardinal {
  return CARDINALS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8];
}
