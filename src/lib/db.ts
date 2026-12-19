import "server-only";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "@/db/schema";

const connect = () =>
  drizzle({ connection: { url: process.env.TURSO_DATABASE_URL!, authToken: process.env.TURSO_AUTH_TOKEN }, schema });

let db: ReturnType<typeof connect> | undefined;

/** The Turso (libSQL) database, connected on first use so builds without credentials still work. */
export async function getDb() {
  return (db ??= connect());
}
