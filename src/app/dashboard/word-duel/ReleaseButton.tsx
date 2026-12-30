"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { DuelBase } from "./duel-base";

/**
 * Gives up a duel the student has not started: with an opponent it goes back
 * to the shared pool for any student at that stage; alone, it is closed.
 */
export function ReleaseButton({
  duelId,
  opponent,
  base = "word-duel",
}: {
  duelId: number;
  opponent: string | null;
  base?: DuelBase;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function release() {
    const message = opponent
      ? `Release this duel? You leave it, and ${opponent}'s duel goes back for another student at this stage to play.`
      : "Release this duel? It will be closed.";
    if (!window.confirm(message)) return;
    setBusy(true);
    const res = await fetch(`/api/${base}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "release", duelId: String(duelId) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) window.alert(data.error || "Could not release the duel");
    setBusy(false);
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={release}
      disabled={busy}
      className="shrink-0 rounded-full border border-line-strong px-2.5 py-0.5 text-xs font-medium text-ink-soft hover:border-poor hover:text-poor transition disabled:opacity-50"
    >
      {busy ? "Releasing…" : "Release"}
    </button>
  );
}
