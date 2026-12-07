"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ReportSubject } from "@/lib/reported-questions";
import { MAX_REJECT_REASON, type ReviewStatus } from "@/lib/review-status";

/**
 * Approve, Reject (opens a box for the reason) and Undo for one bank question.
 * A rejected question can have its reason changed by rejecting it again.
 */
export function QuestionReviewActions({
  subject,
  questionId,
  status,
  rejectReason,
  gif,
}: {
  subject: ReportSubject;
  questionId: number;
  status: ReviewStatus;
  rejectReason: string | null;
  /** "See how it's solved", kept on the same row as the buttons. */
  gif?: React.ReactNode;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  // Busy until the refreshed list arrives, so nothing can be pressed twice.
  const [refreshing, startRefresh] = useTransition();
  const [error, setError] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState(rejectReason ?? "");
  const busy = saving || refreshing;

  const send = async (action: "approve" | "reject" | "undo") => {
    if (action === "reject" && !reason.trim()) {
      setError("Write why it is rejected");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/review", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, questionId, action, ...(action === "reject" ? { reason } : {}) }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not save that");
      setRejecting(false);
      startRefresh(() => router.refresh());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that");
    } finally {
      setSaving(false);
    }
  };

  const reasonId = `reject-reason-${subject}-${questionId}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {status !== "approved" && (
          <button type="button" onClick={() => send("approve")} disabled={busy} className="btn-primary px-4 py-2 text-sm">
            {busy ? "Saving…" : "✓ Approve"}
          </button>
        )}
        {!rejecting && (
          <button
            type="button"
            onClick={() => {
              setReason(rejectReason ?? "");
              setError("");
              setRejecting(true);
            }}
            disabled={busy}
            className="rounded-lg border border-poor px-4 py-2 text-sm font-medium text-poor hover:bg-poor hover:text-white transition disabled:opacity-50"
          >
            {status === "rejected" ? "Change reason" : "✗ Reject"}
          </button>
        )}
        {status !== "todo" && (
          <button type="button" onClick={() => send("undo")} disabled={busy} className="btn-quiet px-4 py-2 text-sm">
            Undo review
          </button>
        )}
        {gif}
      </div>

      {rejecting && (
        <div className="space-y-2">
          <label htmlFor={reasonId} className="label">
            Reason for rejecting
          </label>
          <textarea
            id={reasonId}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={MAX_REJECT_REASON}
            rows={3}
            autoFocus
            placeholder="e.g. The correct answer is C, not B; option D is the same as option A."
            className="field w-full"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => send("reject")}
              disabled={busy || !reason.trim()}
              className="rounded-lg bg-poor px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition disabled:opacity-50"
            >
              {busy ? "Saving…" : status === "rejected" ? "Save reason" : "Reject question"}
            </button>
            <button
              type="button"
              onClick={() => {
                setRejecting(false);
                setError("");
              }}
              disabled={busy}
              className="btn-quiet px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <span className="text-xs text-ink-faint tabular">
              {reason.length}/{MAX_REJECT_REASON}
            </span>
          </div>
        </div>
      )}

      {error && (
        <p className="text-sm text-poor" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
