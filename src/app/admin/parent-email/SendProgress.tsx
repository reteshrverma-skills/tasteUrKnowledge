"use client";

import { useMemo, useState } from "react";

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * The admin's optional note, a live preview of the email exactly as the
 * parent will get it, and the Send button.
 */
export function SendProgress({
  studentId,
  to,
  mailSubject,
  previewHtml,
  noteMark,
  maxLength,
}: {
  studentId: number;
  to: string;
  mailSubject: string;
  /** The email's HTML, with noteMark where the note goes. */
  previewHtml: string;
  noteMark: string;
  maxLength: number;
}) {
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");

  // The same note handling as the server: no note, no paragraph.
  const html = useMemo(() => {
    const trimmed = note.trim();
    return previewHtml.replace(
      `<p>${noteMark}</p>`,
      trimmed ? `<p>${escapeHtml(trimmed).replace(/\r?\n/g, "<br>\n")}</p>` : ""
    );
  }, [note, previewHtml, noteMark]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setError("");
    setSent("");
    try {
      const response = await fetch("/api/admin/parent-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, note }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "The email was not sent");
      setSent(data.sentTo || to);
      setNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The email was not sent");
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={send} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-start">
      <div className="space-y-3">
        <label className="block text-sm">
          <span className="label">Note to the parent (optional)</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={maxLength}
            rows={6}
            placeholder="Shown under the greeting, above the figures"
            className="field mt-1.5 w-full"
          />
        </label>
        <button type="submit" disabled={sending} className="btn-primary px-5 py-2 text-sm disabled:opacity-50">
          {sending ? "Sending…" : "Send email"}
        </button>
        {sent && (
          <p role="status" className="text-sm text-good">
            Sent to {sent}.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-poor">
            {error}
          </p>
        )}
      </div>

      <section aria-label="Email preview" className="rounded-xl border border-line-strong overflow-hidden">
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 bg-ground px-4 py-3 text-sm border-b border-line">
          <dt className="text-ink-soft">From</dt>
          <dd className="text-ink">SIGQS Support &lt;support@sigqs.uk&gt;</dd>
          <dt className="text-ink-soft">To</dt>
          <dd className="text-ink truncate">{to}</dd>
          <dt className="text-ink-soft">Subject</dt>
          <dd className="font-semibold text-ink">{mailSubject}</dd>
        </dl>
        {/* Sandboxed: the preview is the email's own HTML, styled as a mail app would show it. */}
        <iframe title="Email preview" sandbox="" srcDoc={`<body style="margin:16px;background:#fff">${html}</body>`} className="block h-[640px] w-full bg-white" />
      </section>
    </form>
  );
}
