import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { headers } from "next/headers";
import { connection } from "next/server";
import * as schema from "@/db/schema";
import { getDb } from "./cloudflare";

/** Emails listed in ADMIN_EMAILS (comma separated) become admins when they register. */
const adminEmails = () =>
  new Set((process.env.ADMIN_EMAILS ?? "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean));

/** Built per request: the D1 binding only exists inside a request on Workers. */
export async function getAuth() {
  return betterAuth({
    database: drizzleAdapter(await getDb(), { provider: "sqlite", schema }),
    emailAndPassword: { enabled: true, minPasswordLength: 8 },
    user: { additionalFields: { role: { type: "string", defaultValue: "pending", input: false } } },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => ({ data: { ...user, role: adminEmails().has(user.email.toLowerCase()) ? "admin" : "pending" } }),
        },
      },
    },
  });
}

export type Role = (typeof schema.user.$inferSelect)["role"];
export type CurrentUser = { id: string; name: string; email: string; role: Role };

/** The signed-in user, or null. Reads the request, so callers sit behind <Suspense>. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  // Wait for a real request: building the auth instance uses Math.random(), which prerendering rejects.
  await connection();
  const requestHeaders = await headers();
  const session = await (await getAuth()).api.getSession({ headers: requestHeaders });
  if (!session) return null;
  const { id, name, email, role } = session.user as typeof session.user & { role: Role };
  return { id, name, email, role };
}

/** For server actions and route handlers: the user if they have one of the roles, else null. */
export async function requireRole(...roles: Role[]) {
  const user = await getCurrentUser();
  return user && roles.includes(user.role) ? user : null;
}
