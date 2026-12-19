import { presignGet } from "@/lib/r2";

/**
 * Development only: public/media links to the migrated files on disk, but files that members
 * upload go straight to R2. Anything missing on disk is redirected to R2. In production
 * MEDIA_BASE_URL points at R2, so this route is never used.
 */
export async function GET(_request: Request, { params }: RouteContext<"/media/[...path]">) {
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 404 });
  const { path } = await params;
  return Response.redirect(await presignGet(path.join("/")), 307);
}
