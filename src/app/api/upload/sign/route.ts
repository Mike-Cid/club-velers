import { eq } from "drizzle-orm";
import { event } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/cloudflare";
import { presignPut } from "@/lib/r2";
import { extensionOf, kindOf, MAX_FILES_PER_BATCH, MAX_UPLOAD_BYTES, type SignedFile, type SignRequest } from "@/lib/upload-rules";

/** Hands out short-lived URLs so the browser uploads straight to R2. */
export async function POST(request: Request) {
  if (!(await requireRole("member", "admin"))) return new Response(null, { status: 403 });
  const { eventId, variantType, files } = (await request.json()) as SignRequest;
  if (variantType !== "image/webp" && variantType !== "image/jpeg") return new Response(null, { status: 400 });
  if (!Array.isArray(files) || files.length === 0 || files.length > MAX_FILES_PER_BATCH) return new Response(null, { status: 400 });
  if (files.some((file) => !kindOf(file.name) || !(file.size > 0 && file.size <= MAX_UPLOAD_BYTES))) return new Response(null, { status: 400 });
  const db = await getDb();
  if (!(await db.select({ id: event.id }).from(event).where(eq(event.id, eventId)).get())) return new Response(null, { status: 404 });

  const signed: SignedFile[] = await Promise.all(
    files.map(async (file) => {
      const id = crypto.randomUUID().replaceAll("-", "").slice(0, 16);
      const folder = `m/${id}`;
      const [thumb, display, original] = await Promise.all([
        presignPut(`${folder}/thumb.webp`, variantType),
        presignPut(`${folder}/display.webp`, variantType),
        presignPut(`${folder}/original.${extensionOf(file.name)}`, file.type || "application/octet-stream"),
      ]);
      return { id, urls: { thumb, display, original } };
    }),
  );
  return Response.json(signed);
}
