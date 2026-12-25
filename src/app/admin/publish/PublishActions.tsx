"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { PublishSubject, PublishView } from "@/lib/publish";

const MAX_REASON = 1000;

/**
 * Publish (approved items only) and Return with a reason, for one item on the
 * Publish page. Return opens a box for the reason first.
 */
export function PublishActions({ subject, id, view }: { subject: PublishSubject; id: number; view: PublishView }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [returning, setReturning] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const busy = saving || refreshing;

  const send = async (action: "publish" | "return") => {
    if (action === "return" && !reason.trim()) {
      setError("Write why it is returned");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, id, action, ...(action === "return" ? { reason } : {}) }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not save that");
      setReturning(false);
      startRefresh(() => router.refresh());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that");
    } finally {
      setSaving(false);
    }
  };

  const reasonId = `return-reason-${subject}-${id}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {view === "ready" && (
          <button type="button" onClick={() => send("publish")} disabled={busy} className="btn-primary px-4 py-2 text-sm">
            {busy ? "Saving…" : "Publish"}
          </button>
        )}
        {!returning && (
          <button
            type="button"
            onClick={() => {
              setError("");
              setReturning(true);
            }}
            disabled={busy}
            className="rounded-lg border border-poor px-4 py-2 text-sm font-semibold text-poor hover:bg-poor hover:text-white transition disabled:opacity-50"
          >
            ↩ Return
          </button>
        )}
      </div>

      {returning && (
        <div className="space-y-2">
          <label htmlFor={reasonId} className="label">
            Reason for returning
          </label>
          <textarea
            id={reasonId}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={MAX_REASON}
            rows={3}
            autoFocus
            placeholder="e.g. Option C's figure is cut off on small screens."
            className="field w-full"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => send("return")}
              disabled={busy || !reason.trim()}
              className="rounded-lg bg-poor px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition disabled:opacity-50"
            >
              {busy ? "Saving…" : "Return to review"}
            </button>
            <button
              type="button"
              onClick={() => {
                setReturning(false);
                setError("");
              }}
              disabled={busy}
              className="btn-quiet px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <span className="text-xs text-ink-faint tabular">
              {reason.length}/{MAX_REASON}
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
