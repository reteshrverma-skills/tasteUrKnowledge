"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ReportSubject } from "@/lib/reported-questions";

/** Deletes every unused GIF of one subject, after the admin confirms. */
export function DeleteUnusedGifs({ subject, label, count }: { subject: ReportSubject; label: string; count: number }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const busy = saving || refreshing;

  const run = async () => {
    if (!window.confirm(`Delete ${count} unused ${label} GIF${count === 1 ? "" : "s"} from Azure? This cannot be undone.`)) {
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/gifs", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not delete them");
      setMessage(`Deleted ${data.deleted}.${data.failed ? ` ${data.failed} could not be deleted - try again.` : ""}`);
      startRefresh(() => router.refresh());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete them");
    } finally {
      setSaving(false);
    }
  };

  return (
    <span className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="rounded-lg border border-poor px-4 py-2 text-sm font-medium text-poor hover:bg-poor hover:text-white transition disabled:opacity-50"
      >
        {busy ? "Deleting…" : `Delete ${count} unused GIF${count === 1 ? "" : "s"}`}
      </button>
      {message && <span className="text-sm text-good">{message}</span>}
      {error && (
        <span className="text-sm text-poor" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
