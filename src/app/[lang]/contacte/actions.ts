"use server";

import { contactMessage } from "@/db/schema";
import { getDb } from "@/lib/cloudflare";

export type ContactState = { status: "idle" | "sent" | "error"; invalid: string[] };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function sendContact(_: ContactState, data: FormData): Promise<ContactState> {
  // Bots fill the hidden field; pretend it worked so they don't retry.
  if (String(data.get("website") ?? "")) return { status: "sent", invalid: [] };
  const value = (key: string) => String(data.get(key) ?? "").trim();
  const [name, email, subject, message] = ["name", "email", "subject", "message"].map(value);
  const invalid = [!name && "name", !EMAIL.test(email) && "email", !message && "message"].filter((key): key is string => Boolean(key));
  if (invalid.length || name.length > 200 || subject.length > 200 || message.length > 5000) return { status: "error", invalid };
  await (await getDb()).insert(contactMessage).values({
    id: crypto.randomUUID(),
    name,
    email,
    subject: subject || null,
    message,
    createdAt: new Date(),
  });
  return { status: "sent", invalid: [] };
}
