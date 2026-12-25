"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { segmentsOf } from "@/lib/story-cloze-rules";

type Status = "draft" | "approved" | "rejected" | "published";
type Settable = "draft" | "approved" | "rejected";

const STATUS: Record<Status, { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "bg-fair-tint text-fair" },
  approved: { label: "Approved", cls: "bg-good-tint text-good" },
  published: { label: "Published", cls: "bg-good text-white" },
  rejected: { label: "Rejected", cls: "bg-poor-tint text-poor" },
};

export type StoryRowData = {
  id: number;
  title: string;
  stage: string;
  status: string;
  source: string;
  story: string;
  distractors: string[];
  rejectReason: string | null;
  blanks: { blankNo: number; answer: string; explanation: string | null }[];
  blankCount: number;
  attemptCount: number;
};

/** One story in the admin list, with an inline preview and approve / reject / back to draft. */
export function StoryRow({ s }: { s: StoryRowData }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<Settable | null>(null);
  const [error, setError] = useState("");
  const status = (s.status as Status) in STATUS ? (s.status as Status) : "draft";
  const answers = new Map(s.blanks.map((b) => [b.blankNo, b.answer]));

  async function setStatus(next: Settable) {
    setBusy(next);
    setError("");
    try {
      const res = await fetch(`/api/admin/story-cloze/${s.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next, reason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not change the status");
      setReason("");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not change the status");
    } finally {
      setBusy(null);
    }
  }

  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="min-w-0">
          <Link href={`/admin/story-cloze/${s.id}`} className="font-medium text-ink hover:text-brand">
            {s.title}
          </Link>
          <span className="ml-2 text-xs text-ink-faint">
            ID {s.id} · {s.stage} · {s.blankCount} blanks · {s.attemptCount} goes
            {s.source === "ai" ? " · drafted by Claude" : ""}
          </span>
        </span>
        <span className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="btn-quiet px-3 py-1 text-xs"
            aria-expanded={open}
          >
            {open ? "Hide preview" : "Preview"}
          </button>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS[status].cls}`}>
            {STATUS[status].label}
          </span>
        </span>
      </div>

      {open && (
        <div className="mt-3 rounded-xl border border-line bg-ground/50 p-4 space-y-3">
          <p className="text-sm leading-8 text-ink whitespace-pre-line">
            {segmentsOf(s.story).map((seg, i) =>
              "text" in seg ? (
                <span key={i}>{seg.text}</span>
              ) : (
                <span key={i} className="mx-0.5 rounded-md bg-good-tint px-1.5 py-0.5 font-semibold text-good">
                  ({seg.blank}) {answers.get(seg.blank) ?? "?"}
                </span>
              )
            )}
          </p>

          {s.distractors.length > 0 && (
            <p className="text-sm text-ink-soft">
              <span className="label mr-2">Extra words</span>
              {s.distractors.map((w) => (
                <span key={w} className="mr-1.5 rounded-md bg-poor-tint px-1.5 py-0.5 text-poor">{w}</span>
              ))}
            </p>
          )}

          {s.blanks.some((b) => b.explanation) && (
            <ul className="text-sm text-ink-soft space-y-0.5">
              {s.blanks.map((b) => (
                <li key={b.blankNo}>
                  <strong className="text-ink">({b.blankNo}) {b.answer}</strong>
                  {b.explanation ? ` - ${b.explanation}` : ""}
                </li>
              ))}
            </ul>
          )}

          {status === "rejected" && s.rejectReason && (
            <p className="text-sm text-poor">Rejected: {s.rejectReason}</p>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
            {/* Live for students: only Return on the Publish page takes it back. */}
            {status === "published" && (
              <span className="text-sm text-ink-soft">Published - return it from the Publish page to change it.</span>
            )}
            {status !== "approved" && status !== "published" && (
              <button type="button" onClick={() => setStatus("approved")} disabled={busy !== null} className="btn-primary px-4 py-2 text-sm">
                {busy === "approved" ? "Approving…" : "Approve"}
              </button>
            )}
            {status !== "draft" && status !== "published" && (
              <button type="button" onClick={() => setStatus("draft")} disabled={busy !== null} className="btn-quiet px-4 py-2 text-sm">
                {busy === "draft" ? "Moving…" : "Back to draft"}
              </button>
            )}
            {status !== "rejected" && status !== "published" && (
              <span className="flex flex-wrap gap-2">
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason for rejecting"
                  className="field text-sm w-56"
                  maxLength={1000}
                />
                <button
                  type="button"
                  onClick={() => setStatus("rejected")}
                  disabled={busy !== null || !reason.trim()}
                  className="rounded-lg border border-poor/40 px-4 py-2 text-sm font-medium text-poor hover:bg-poor-tint disabled:opacity-50"
                >
                  {busy === "rejected" ? "Rejecting…" : "Reject"}
                </button>
              </span>
            )}
            <Link href={`/admin/story-cloze/${s.id}`} className="btn-quiet px-4 py-2 text-sm">
              Edit
            </Link>
          </div>
          {error && <p className="text-sm text-poor" role="alert">{error}</p>}
        </div>
      )}
    </li>
  );
}
