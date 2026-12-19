import "server-only";
import { AwsClient } from "aws4fetch";

/**
 * R2 through its S3 API (not the Worker binding), so presigned browser uploads,
 * checks and deletes all hit the same real bucket in development and production.
 */
function client() {
  const { R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
  if (!R2_ACCOUNT_ID || !R2_BUCKET || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) throw new Error("R2 credentials are not configured");
  return {
    aws: new AwsClient({ accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY, service: "s3", region: "auto" }),
    base: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET}`,
  };
}

const UPLOAD_TTL_SECONDS = 15 * 60;

export async function presignPut(key: string, contentType: string) {
  const { aws, base } = client();
  const url = new URL(`${base}/${key}`);
  url.searchParams.set("X-Amz-Expires", String(UPLOAD_TTL_SECONDS));
  const signed = await aws.sign(new Request(url, { method: "PUT", headers: { "content-type": contentType } }), {
    aws: { signQuery: true, allHeaders: true },
  });
  return signed.url;
}

/** Short-lived read link; only used by the development media fallback. */
export async function presignGet(key: string) {
  const { aws, base } = client();
  const url = new URL(`${base}/${key}`);
  url.searchParams.set("X-Amz-Expires", String(UPLOAD_TTL_SECONDS));
  return (await aws.sign(new Request(url), { aws: { signQuery: true } })).url;
}

export async function objectExists(key: string) {
  const { aws, base } = client();
  return (await aws.fetch(`${base}/${key}`, { method: "HEAD" })).ok;
}

/** Deletes every object under `prefix` (a media folder has at most four). */
export async function deletePrefix(prefix: string) {
  const { aws, base } = client();
  const list = await (await aws.fetch(`${base}?list-type=2&prefix=${encodeURIComponent(prefix)}`)).text();
  const keys = [...list.matchAll(/<Key>([^<]+)<\/Key>/g)].map((match) => match[1]);
  await Promise.all(keys.map((key) => aws.fetch(`${base}/${key}`, { method: "DELETE" })));
}
