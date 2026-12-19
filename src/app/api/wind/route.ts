import { fetchWind } from "@/lib/wind";

export async function GET() {
  const reading = await fetchWind();
  return Response.json(reading, {
    status: reading ? 200 : 503,
    headers: { "Cache-Control": "public, max-age=60, s-maxage=60" },
  });
}
