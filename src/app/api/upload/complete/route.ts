import { media } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/cloudflare";
import { objectExists } from "@/lib/r2";
import { extensionOf, kindOf, type CompleteRequest } from "@/lib/upload-rules";

type NewMedia = typeof media.$inferInsert;

/** Records uploaded files once their objects are in R2. Admin uploads publish directly. */
export async function POST(request: Request) {
  const user = await requireRole("member", "admin");
  if (!user) return new Response(null, { status: 403 });
  const { eventId, items } = (await request.json()) as CompleteRequest;
  if (!Array.isArray(items) || items.length === 0) return new Response(null, { status: 400 });

  const rows: NewMedia[] = [];
  for (const item of items) {
    const kind = kindOf(item.name);
    const ext = extensionOf(item.name);
    if (!kind) return new Response(null, { status: 400 });
    const valid = /^[a-f0-9]{16}$/.test(item.id) && item.width > 0 && item.height > 0 && item.lqip.startsWith("data:image/");
    if (!valid || !(await objectExists(`m/${item.id}/original.${ext}`))) return new Response(null, { status: 400 });
    rows.push({
      id: item.id,
      eventId,
      kind,
      width: Math.round(item.width),
      height: Math.round(item.height),
      lqip: item.lqip,
      originalExt: ext,
      originalBytes: item.bytes,
      durationSeconds: item.durationSeconds && Math.round(item.durationSeconds),
      uploaderName: user.name,
      uploaderUserId: user.id,
      status: user.role === "admin" ? ("approved" as const) : ("pending" as const),
      sortKey: item.takenAt.slice(0, 19),
      createdAt: new Date(),
    });
  }
  await (await getDb()).insert(media).values(rows);
  return Response.json({ saved: rows.length });
}
