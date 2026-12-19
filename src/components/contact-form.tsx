"use client";

import { useActionState } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import { sendContact, type ContactState } from "@/app/[lang]/contacte/actions";

export function ContactForm({ t }: { t: Dictionary["contact"] }) {
  const [state, action, pending] = useActionState(sendContact, { status: "idle", invalid: [] } as ContactState);
  if (state.status === "sent") return <p className="notice strong" role="status">{t.sent}</p>;
  const invalid = (key: string) => state.invalid.includes(key);
  const error = (key: string, text: string) => invalid(key) && <p id={`${key}-error`} className="error">{text}</p>;

  return (
    <form className="form" action={action} noValidate>
      {state.status === "error" && <p className="notice" role="alert">{t.error}</p>}
      <div className="field" data-invalid={invalid("name")}>
        <label htmlFor="name">{t.name}</label>
        <input id="name" name="name" autoComplete="name" required aria-invalid={invalid("name")} aria-describedby={invalid("name") ? "name-error" : undefined} />
        {error("name", t.required)}
      </div>
      <div className="field" data-invalid={invalid("email")}>
        <label htmlFor="email">{t.email}</label>
        <input id="email" name="email" type="email" autoComplete="email" required aria-invalid={invalid("email")} aria-describedby={invalid("email") ? "email-error" : undefined} />
        {error("email", t.invalidEmail)}
      </div>
      <div className="field">
        <label htmlFor="subject">{t.subject}</label>
        <input id="subject" name="subject" />
      </div>
      <div className="field" data-invalid={invalid("message")}>
        <label htmlFor="message">{t.message}</label>
        <textarea id="message" name="message" required aria-invalid={invalid("message")} aria-describedby={invalid("message") ? "message-error" : undefined} />
        {error("message", t.required)}
      </div>
      <div className="honeypot" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <div><button className="btn solid" disabled={pending}>{pending ? t.sending : t.send}</button></div>
    </form>
  );
}
