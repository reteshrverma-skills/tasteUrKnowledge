"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ReportSubject } from "@/lib/reported-questions";
import { NVR_STAGES, difficultyStyle } from "@/lib/level-style";
import { DIFFICULTY_LEVELS, MAX_REJECT_REASON, type DifficultyLevel, type ReviewStatus } from "@/lib/review-status";

const LEVEL_TONE: Record<DifficultyLevel, string> = {
  Easy: "border-good bg-good text-white",
  Medium: "border-warm bg-warm text-white",
  Hard: "border-poor bg-poor text-white",
};

/**
 * Approve, Reject (opens a box for the reason) and Undo for one bank question.
 * A rejected question can have its reason changed by rejecting it again.
 * Easy / Medium / Hard sets how hard it is, saved on click; pressing the
 * chosen one again clears it. The stage buttons above it move the question
 * to another stage, saved on click.
 */
export function QuestionReviewActions({
  subject,
  questionId,
  status,
  rejectReason,
  difficulty,
  stage,
  gif,
}: {
  subject: ReportSubject;
  questionId: number;
  status: ReviewStatus;
  rejectReason: string | null;
  difficulty: DifficultyLevel | null;
  /** The question's stage, e.g. "Challenger". */
  stage: string | null;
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

  const send = async (
    action: "approve" | "reject" | "undo" | "difficulty" | "stage",
    level?: DifficultyLevel | null,
    toStage?: string
  ) => {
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
        body: JSON.stringify({
          subject,
          questionId,
          action,
          ...(action === "reject" ? { reason } : {}),
          ...(action === "difficulty" ? { level } : {}),
          ...(action === "stage" ? { stage: toStage } : {}),
        }),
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
          <button type="button" onClick={() => send("approve")} disabled={busy} className="btn-primary border border-brand px-3 py-1 text-xs">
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
            className="rounded-lg border border-poor px-3 py-1 text-xs font-semibold text-poor hover:bg-poor hover:text-white transition disabled:opacity-50"
          >
            {status === "rejected" ? "Change reason" : "✗ Reject"}
          </button>
        )}
        {status !== "todo" && (
          <button type="button" onClick={() => send("undo")} disabled={busy} className="btn-quiet px-3 py-1 text-xs">
            Undo review
          </button>
        )}
        {gif}
        <div className="ml-auto flex flex-col items-end gap-2">
        <div className="flex flex-wrap justify-end items-center gap-2" role="group" aria-label="Stage">
          {NVR_STAGES.map((s) => {
            const chosen = stage?.toLowerCase() === s.toLowerCase();
            return (
              <button
                key={s}
                type="button"
                aria-pressed={chosen}
                onClick={() => !chosen && send("stage", undefined, s)}
                disabled={busy}
                title={chosen ? "Current stage" : `Move to ${s}`}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition disabled:opacity-50 ${
                  chosen ? "bg-brand text-white border-brand" : `${difficultyStyle(s)} hover:brightness-[0.97]`
                }`}
              >
                {s}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap justify-end items-center gap-2" role="group" aria-label="Difficulty">
          {DIFFICULTY_LEVELS.map((level) => {
            const chosen = difficulty === level;
            return (
              <button
                key={level}
                type="button"
                aria-pressed={chosen}
                onClick={() => send("difficulty", chosen ? null : level)}
                disabled={busy}
                title={chosen ? "Press again to clear" : undefined}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition disabled:opacity-50 ${
                  chosen ? LEVEL_TONE[level] : "border-line-strong text-ink-soft hover:border-brand hover:text-brand"
                }`}
              >
                {level}
              </button>
            );
          })}
        </div>
        </div>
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
