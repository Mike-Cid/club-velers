"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import { authClient } from "@/lib/auth-client";

/** Login and "request access" side by side; accounts start as pending until an admin approves. */
export function AuthForms({ t }: { t: Dictionary["members"] }) {
  const router = useRouter();
  const [error, setError] = useState<{ form: "login" | "register"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(form: "login" | "register", data: FormData) {
    setBusy(true);
    setError(null);
    const email = String(data.get("email"));
    const password = String(data.get("password"));
    const result = form === "login"
      ? await authClient.signIn.email({ email, password })
      : await authClient.signUp.email({ email, password, name: String(data.get("name")) });
    setBusy(false);
    if (result.error) setError({ form, text: form === "login" ? t.loginError : t.registerError });
    else router.refresh();
  }

  return (
    <div className="two-col">
      <form className="form" action={(data) => submit("login", data)}>
        <h2 className="section-title">{t.loginTitle}</h2>
        <div className="field">
          <label htmlFor="login-email">{t.email}</label>
          <input id="login-email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="field">
          <label htmlFor="login-password">{t.password}</label>
          <input id="login-password" name="password" type="password" autoComplete="current-password" required />
        </div>
        {error?.form === "login" && <p className="notice" role="alert">{error.text}</p>}
        <div><button className="btn solid" disabled={busy}>{t.login}</button></div>
      </form>
      <form className="form" action={(data) => submit("register", data)}>
        <h2 className="section-title">{t.registerTitle}</h2>
        <p>{t.registerIntro}</p>
        <div className="field">
          <label htmlFor="register-name">{t.name}</label>
          <input id="register-name" name="name" autoComplete="name" required />
        </div>
        <div className="field">
          <label htmlFor="register-email">{t.email}</label>
          <input id="register-email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="field">
          <label htmlFor="register-password">{t.password}</label>
          <input id="register-password" name="password" type="password" autoComplete="new-password" minLength={8} required aria-describedby="password-hint" />
          <p id="password-hint" className="hint">{t.passwordHint}</p>
        </div>
        {error?.form === "register" && <p className="notice" role="alert">{error.text}</p>}
        <div><button className="btn" disabled={busy}>{t.register}</button></div>
      </form>
    </div>
  );
}

export function LogoutButton({ label }: { label: string }) {
  const router = useRouter();
  return (
    <button className="btn" onClick={async () => { await authClient.signOut(); router.refresh(); }}>
      {label}
    </button>
  );
}
