"use client";

import { useEffect, useRef, useState } from "react";
import { decodeGif, type GifFrames } from "@/lib/gif-frames";

/**
 * "See how it's solved" on one answer-sheet question: opens the question's
 * walk-through. It plays through on its own in AUTO_PLAY_MS; the child can
 * pause it at any point and move step by step with Back / Next. Fetched only
 * once the button is pressed.
 */
const AUTO_PLAY_MS = 7000;

export function AnswerGif({ src, small = false }: { src: string; /** Compact button, e.g. beside the admin review buttons. */ small?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [open, setOpen] = useState(false);
  const [gif, setGif] = useState<GifFrames | null>(null);
  const [failed, setFailed] = useState(false);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // Load and decode once, the first time it is opened.
  useEffect(() => {
    if (!open || gif || failed) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(src);
        if (!res.ok) throw new Error(String(res.status));
        const decoded = decodeGif(await res.arrayBuffer());
        if (!cancelled) setGif(decoded);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, gif, failed, src]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !gif) return;
    c.width = gif.width;
    c.height = gif.height;
    c.getContext("2d")?.putImageData(gif.frames[step], 0, 0);
  }, [gif, step, open]);

  const total = gif?.frames.length ?? 0;
  const last = step >= total - 1;
  // Still auto-running: it stops by itself on the last step.
  const running = playing && !last && total > 1;

  // Auto run: the whole walk-through takes AUTO_PLAY_MS, then stops on the last step.
  useEffect(() => {
    if (!open || !running) return;
    const t = setTimeout(() => setStep((s) => s + 1), AUTO_PLAY_MS / (total - 1));
    return () => clearTimeout(t);
  }, [open, running, step, total]);

  // Any manual step stops the auto run.
  const next = () => {
    setPlaying(false);
    setStep((s) => (s >= total - 1 ? 0 : s + 1));
  };
  const back = () => {
    setPlaying(false);
    setStep((s) => Math.max(0, s - 1));
  };
  const togglePlay = () => {
    if (running) return setPlaying(false);
    if (last) setStep(0);
    setPlaying(true);
  };

  const show = () => {
    setStep(0);
    setPlaying(true);
    setOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={show}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-brand/40 px-3 text-brand hover:bg-brand hover:text-white transition ${
          small ? "py-1 text-xs font-semibold" : "py-1.5 text-sm font-medium"
        }`}
      >
        ▶ See how it&apos;s solved
      </button>

      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        onKeyDown={(e) => {
          if (!total) return;
          if (e.key === "ArrowRight") next();
          if (e.key === "ArrowLeft") back();
          if (e.key === " " && e.target === e.currentTarget) {
            e.preventDefault();
            togglePlay();
          }
        }}
        className="m-auto w-[min(94vw,52rem)] max-h-[96vh] overflow-hidden rounded-2xl p-0 backdrop:bg-black/60"
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-line">
          <p className="font-semibold text-ink">
            How it&apos;s solved
            {total > 1 && (
              <span className="ml-2 text-sm font-medium text-ink-soft tabular">
                Step {step + 1} of {total}
              </span>
            )}
          </p>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close"
            className="rounded-lg px-2 py-1 text-ink-soft hover:text-ink hover:bg-ground transition"
          >
            ✕
          </button>
        </div>

        <div className="p-4 bg-white">
          {failed ? (
            <p className="py-10 text-center text-sm text-poor">Could not load the walk-through - please try again.</p>
          ) : gif ? (
            <canvas
              ref={canvas}
              role="img"
              aria-label={`Walk-through of the answer, step ${step + 1} of ${total}`}
              className="block w-full h-auto max-h-[calc(96vh-10rem)] object-contain"
            />
          ) : (
            <p className="py-10 text-center text-sm text-ink-soft">Loading…</p>
          )}
        </div>

        {total > 1 && (
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-line">
            <button
              type="button"
              onClick={back}
              disabled={step === 0}
              className="btn-quiet shrink-0 whitespace-nowrap px-5 py-2 text-sm disabled:opacity-40"
            >
              ← Back
            </button>
            <div className="flex min-w-0 flex-1 flex-col items-center gap-2">
              <button
                type="button"
                onClick={togglePlay}
                autoFocus
                aria-pressed={running}
                className="btn-quiet whitespace-nowrap px-4 py-1.5 text-sm"
              >
                {running ? "❚❚ Pause" : last ? "▶ Play again" : "▶ Play"}
              </button>
              <div className="flex flex-wrap justify-center gap-1.5" aria-hidden>
                {gif!.frames.map((_, i) => (
                  <span key={i} className={`h-2 w-2 rounded-full ${i === step ? "bg-brand" : "bg-line-strong"}`} />
                ))}
              </div>
            </div>
            <button type="button" onClick={next} className="btn-primary shrink-0 whitespace-nowrap px-5 py-2 text-sm">
              {last ? "Start again ↺" : "Next step →"}
            </button>
          </div>
        )}
      </dialog>
    </>
  );
}
