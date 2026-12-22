"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ReviewerRow } from "@/lib/reviewers";

/** One student with a button that turns their Reviewer switch on or off. */
export function ReviewerSwitch({ row }: { row: ReviewerRow }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggle() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/reviewers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: row.id, on: !row.isReviewer }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not change the Reviewer switch");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not change the Reviewer switch");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-2.5">
      <span className="min-w-0">
        <span className="font-medium text-ink">{row.name || row.profileName}</span>
        <span className="ml-2 text-xs text-ink-faint">@{row.profileName}</span>
        {row.isReviewer && (
          <span className="ml-2 rounded-full bg-explorer-tint px-2 py-0.5 text-xs font-medium text-explorer">Reviewer</span>
        )}
      </span>
      <span className="flex items-center gap-2">
        {error && <span className="text-xs text-poor" role="alert">{error}</span>}
        <button
          type="button"
          onClick={toggle}
          disabled={busy}
          className={row.isReviewer ? "btn-quiet px-3 py-1.5 text-sm" : "btn-primary px-3 py-1.5 text-sm"}
        >
          {busy ? "Saving…" : row.isReviewer ? "Remove Reviewer" : "Make Reviewer"}
        </button>
      </span>
    </li>
  );
}
