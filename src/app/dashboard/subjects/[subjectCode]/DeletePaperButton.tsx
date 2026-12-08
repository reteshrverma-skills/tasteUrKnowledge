"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Removes a paper the student uploaded that has not been marked yet. The
 * file leaves storage; the rows are only marked removed (deletedAt).
 */
export function DeletePaperButton({ paperId, testName }: { paperId: string; testName: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const remove = async (e: React.MouseEvent) => {
    // The button sits in a <summary>: do not open / close the test.
    e.preventDefault();
    e.stopPropagation();
    if (!confirm(`Delete the uploaded paper "${testName}"? This cannot be undone.`)) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/student/papers/${paperId}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Could not delete the paper");
      }
      router.refresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Could not delete the paper");
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={remove}
      disabled={busy}
      className="text-ink-soft hover:text-poor transition disabled:opacity-50"
    >
      {busy ? "Deleting…" : "🗑 Delete"}
    </button>
  );
}
