// Loads the migrated club content (galleries and photos) into the Turso database.
// Usage: npm run db:seed (reads TURSO_DATABASE_URL and TURSO_AUTH_TOKEN from .env.local).
import { readFile } from "node:fs/promises";
import { createClient } from "@libsql/client";

const client = createClient({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN });
await client.executeMultiple(await readFile(new URL("../drizzle/seed.sql", import.meta.url), "utf8"));
const { rows } = await client.execute("SELECT (SELECT count(*) FROM event) AS galleries, (SELECT count(*) FROM media) AS photos");
console.log(`Seed applied: ${rows[0].galleries} galleries, ${rows[0].photos} photos.`);
client.close();
