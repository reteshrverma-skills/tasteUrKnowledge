"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ReportSubject } from "@/lib/reported-questions";

/** Marks one reported question reviewed, or (when it already is) reopens it. */
export function ReviewButton({
  subject,
  questionId,
  reviewed,
}: {
  subject: ReportSubject;
  questionId: number;
  /** Already reviewed, so the button puts it back in the queue. */
  reviewed: boolean;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  // Busy until the refreshed list arrives, so it cannot be pressed twice.
  const [refreshing, startRefresh] = useTransition();
  const [error, setError] = useState("");
  const busy = saving || refreshing;

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/reported-questions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, questionId, reviewed: !reviewed }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not save that");
      startRefresh(() => router.refresh());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that");
    } finally {
      setSaving(false);
    }
  };

  return (
    <span className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={save}
        disabled={busy}
        className={`${reviewed ? "btn-quiet" : "btn-primary"} px-4 py-2 text-sm`}
      >
        {busy ? "Saving…" : reviewed ? "Reopen" : "Mark as reviewed"}
      </button>
      {error && (
        <span className="text-sm text-poor" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
