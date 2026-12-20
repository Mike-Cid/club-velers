/** Liveness check for Render: answers while the server is up, without touching the database or the wind station. */
export function GET() {
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
