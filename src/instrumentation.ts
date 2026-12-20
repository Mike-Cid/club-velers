/** When the Node.js server boots, starts storing the station's readings for the wind averages. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startWindCollector } = await import("./lib/wind-history");
  startWindCollector();
}
