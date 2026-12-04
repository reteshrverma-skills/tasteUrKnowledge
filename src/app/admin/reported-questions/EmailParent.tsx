"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ReportSubject } from "@/lib/reported-questions";

/** "Email parent" on one report: opens a window to write the response and send it. */
export function EmailParent({
  label,
  subject,
  rowId,
  parent,
  mailSubject,
  before,
  after,
  maxLength,
}: {
  label: string;
  subject: ReportSubject;
  rowId: number;
  parent: { name: string; email: string };
  mailSubject: string;
  /** The fixed wording above and below the response. */
  before: string;
  after: string;
  maxLength: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const fieldId = useId();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/admin/reported-questions/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, rowId, message }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "The email was not sent");
      setSent(true);
      setMessage("");
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The email was not sent");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <span className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-right text-sm">
        {sent && (
          <span role="status" className="font-semibold text-good">
            ✓ Sent to {parent.email}
          </span>
        )}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn-quiet px-4 py-2 text-sm"
        >
          ✉ {label}{sent && " again"}
        </button>
      </span>

      {/* Clicking outside does not close it, so a half-written response is not lost. */}
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        aria-label="Email parent"
        className="m-auto w-[min(92vw,40rem)] rounded-2xl p-0 bg-surface text-ink backdrop:bg-black/60"
      >
        <form onSubmit={send}>
          <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-line">
            <p className="font-semibold">Email parent</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="rounded-lg px-2 py-1 text-ink-soft hover:text-ink hover:bg-ground transition"
            >
              ✕
            </button>
          </div>

          <div className="p-5 space-y-4 text-sm">
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
              <dt className="text-ink-soft">To</dt>
              <dd className="break-words">
                {parent.name} ({parent.email})
              </dd>
              <dt className="text-ink-soft">From</dt>
              <dd>support@sigqs.uk</dd>
              <dt className="text-ink-soft">Subject</dt>
              <dd>{mailSubject}</dd>
            </dl>

            <p className="whitespace-pre-wrap break-words rounded-lg border border-line bg-ground p-3 text-ink-soft">
              {before}
            </p>

            <div>
              <label htmlFor={fieldId} className="label">
                Your response
              </label>
              <textarea
                id={fieldId}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={maxLength}
                rows={6}
                required
                autoFocus
                className="field"
              />
            </div>

            <div>
              <p className="label">Included below your response</p>
              <p className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-ground p-3 text-ink-soft">
                {after}
              </p>
            </div>

            {error && (
              <p className="text-poor" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-3 px-5 py-3 border-t border-line">
            <button type="button" onClick={() => setOpen(false)} className="btn-quiet px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={sending || !message.trim()} className="btn-primary px-4 py-2 text-sm">
              {sending ? "Sending…" : "Send email"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
