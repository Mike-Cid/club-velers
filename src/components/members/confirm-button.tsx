"use client";

import { useEffect, useState } from "react";

/** Two-step button for actions that cannot be undone: the first click asks, the second one runs. */
export function ConfirmButton({ label, confirmLabel, onConfirm }: { label: string; confirmLabel: string; onConfirm: () => Promise<unknown> }) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);

  async function click() {
    if (!armed) {
      setArmed(true);
      return;
    }
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
      setArmed(false);
    }
  }

  return (
    <button type="button" className={`btn${armed ? " danger" : ""}`} onClick={click} disabled={busy} aria-live="polite">
      {armed ? confirmLabel : label}
    </button>
  );
}
