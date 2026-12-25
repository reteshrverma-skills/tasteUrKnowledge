"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  MAX_BLANKS,
  MIN_BLANKS,
  STORY_STAGES,
  draftProblems,
  fromMarkup,
  segmentsOf,
  wordList,
} from "@/lib/story-cloze-rules";

interface Story {
  id: number;
  title: string;
  stage: string;
  markup: string;
  explanations: string[];
  distractors: string[];
  status: "draft" | "approved" | "rejected" | "published";
  rejectReason: string | null;
  source: string;
  reviewedAt: Date | null;
  reviewedBy: string | null;
  attempts: number;
}

async function send(url: string, body: unknown, method = "POST") {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong");
  return data;
}

/**
 * The Story Cloze editor: write the story with answers in [[brackets]], a
 * reason per blank and the extra words - or have Claude draft it - with a
 * live preview. Saving keeps it as a draft; Approve, then Publish (on the
 * Publish page) makes it visible. A published story cannot be changed here.
 */
export function StoryEditor({ story, aiEnabled }: { story: Story | null; aiEnabled: boolean }) {
  const router = useRouter();
  const [title, setTitle] = useState(story?.title ?? "");
  const [stage, setStage] = useState(story?.stage ?? "Starter");
  const [markup, setMarkup] = useState(story?.markup ?? "");
  const [explanations, setExplanations] = useState<string[]>(story?.explanations ?? []);
  const [extra, setExtra] = useState((story?.distractors ?? []).join(", "));
  const [source, setSource] = useState<"admin" | "ai">(story?.source === "ai" ? "ai" : "admin");
  const [prompt, setPrompt] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [dirty, setDirty] = useState(story === null);

  const { story: stored, answers } = fromMarkup(markup);
  const draft = { title, stage, markup, explanations: answers.map((_, i) => explanations[i] ?? ""), distractors: wordList(extra) };
  const problems = draftProblems(draft);
  const edit = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setDirty(true);
    setDone("");
  };

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    setError("");
    setDone("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(null);
    }
  }

  const generate = () =>
    run("generate", async () => {
      const d = await send("/api/admin/story-cloze/generate", { stage, instructions: prompt });
      setTitle(d.title);
      setMarkup(d.markup);
      setExplanations(d.explanations);
      setExtra(d.distractors.join(", "));
      setSource("ai");
      setDirty(true);
      setDone("Draft ready - check it, then Save.");
    });

  const save = () =>
    run("save", async () => {
      const body = { ...draft, source };
      if (story) {
        await send(`/api/admin/story-cloze/${story.id}`, body, "PATCH");
        setDirty(false);
        setDone("Saved as a draft. Approve and publish it to show it to students.");
        router.refresh();
      } else {
        const { id } = await send("/api/admin/story-cloze", body);
        router.push(`/admin/story-cloze/${id}`);
      }
    });

  const setStatus = (status: "approved" | "rejected" | "draft") =>
    run(status, async () => {
      await send(`/api/admin/story-cloze/${story!.id}/status`, { status, reason });
      setReason("");
      setDone(
        status === "approved"
          ? "Approved - publish it from the Publish page to show it to students."
          : status === "rejected"
          ? "Rejected."
          : "Back to draft."
      );
      router.refresh();
    });

  return (
    <div className="grid gap-5 lg:grid-cols-2 items-start">
      <section className="card p-5 space-y-4">
        <h1 className="font-display text-xl font-semibold text-ink">{story ? `Edit story ${story.id}` : "New story"}</h1>

        {aiEnabled && (
          <div className="rounded-xl border border-explorer/30 bg-explorer-tint p-4 space-y-2">
            <p className="text-sm font-semibold text-ink">Draft with Claude</p>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={2}
              placeholder="Optional: a theme or idea, e.g. two friends find a lost puppy at the beach"
              className="field w-full text-sm"
            />
            <button type="button" onClick={generate} disabled={busy !== null} className="btn-quiet px-4 py-2 text-sm">
              {busy === "generate" ? "Writing… (about a minute)" : `Generate a ${stage} story`}
            </button>
            <p className="text-xs text-ink-faint">Fills the form below with 5 blanks and 3 extra words. Nothing is saved until you click Save.</p>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
          <label className="text-sm">
            <span className="label">Title</span>
            <input value={title} onChange={(e) => edit(setTitle)(e.target.value)} className="field mt-1.5 w-full" maxLength={200} />
          </label>
          <label className="text-sm">
            <span className="label">Stage</span>
            <select value={stage} onChange={(e) => edit(setStage)(e.target.value)} className="field mt-1.5 w-full">
              {STORY_STAGES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="block text-sm">
          <span className="label">Story</span>
          <span className="block text-xs text-ink-faint mt-0.5">
            Put each answer in double brackets: they found a [[dusty]] wooden box. {MIN_BLANKS}-{MAX_BLANKS} blanks.
          </span>
          <textarea
            value={markup}
            onChange={(e) => edit(setMarkup)(e.target.value)}
            rows={12}
            className="field mt-1.5 w-full text-sm leading-relaxed"
          />
        </label>

        {answers.length > 0 && (
          <div className="space-y-2">
            <p className="label">Why each answer fits (shown after marking)</p>
            {answers.map((a, i) => (
              <label key={i} className="flex items-center gap-2 text-sm">
                <span className="w-28 shrink-0 font-medium text-ink truncate">
                  ({i + 1}) {a}
                </span>
                <input
                  value={explanations[i] ?? ""}
                  onChange={(e) => {
                    const next = [...explanations];
                    next[i] = e.target.value;
                    edit(setExplanations)(next);
                  }}
                  className="field w-full text-sm"
                  maxLength={500}
                />
              </label>
            ))}
          </div>
        )}

        <label className="block text-sm">
          <span className="label">Extra words (fit no blank), comma separated</span>
          <input value={extra} onChange={(e) => edit(setExtra)(e.target.value)} className="field mt-1.5 w-full" placeholder="sleepy, angry, tiny" />
        </label>

        {problems.length > 0 && (
          <ul className="text-sm text-poor list-disc pl-5 space-y-0.5">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        {error && <p className="text-sm text-poor" role="alert">{error}</p>}
        {done && <p className="text-sm text-good font-semibold" role="status">✓ {done}</p>}

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={save} disabled={busy !== null || problems.length > 0 || !dirty} className="btn-primary px-5 py-2 text-sm">
            {busy === "save" ? "Saving…" : "Save as draft"}
          </button>
        </div>

        {story && (
          <div className="pt-4 border-t border-line space-y-3">
            <p className="text-sm">
              Status:{" "}
              <strong className={story.status === "approved" || story.status === "published" ? "text-good" : story.status === "rejected" ? "text-poor" : "text-fair"}>
                {story.status === "published"
                  ? "Published"
                  : story.status === "approved"
                  ? "Approved"
                  : story.status === "rejected"
                  ? "Rejected"
                  : "Draft"}
              </strong>
              {story.reviewedBy && <span className="text-ink-faint"> · by {story.reviewedBy}</span>}
              <span className="text-ink-faint"> · {story.attempts} goes by students</span>
            </p>
            {story.rejectReason && <p className="text-sm text-poor whitespace-pre-line">Reason: {story.rejectReason}</p>}
            {story.status === "published" ? (
              <p className="text-xs text-ink-faint">Published - return it from the Publish page to change it.</p>
            ) : dirty ? (
              <p className="text-xs text-ink-faint">Save your changes before approving.</p>
            ) : (
              <div className="flex flex-wrap items-start gap-2">
                {story.status !== "approved" && (
                  <button type="button" onClick={() => setStatus("approved")} disabled={busy !== null} className="btn-primary px-4 py-2 text-sm">
                    Approve
                  </button>
                )}
                {story.status !== "draft" && (
                  <button type="button" onClick={() => setStatus("draft")} disabled={busy !== null} className="btn-quiet px-4 py-2 text-sm">
                    Back to draft
                  </button>
                )}
                {story.status !== "rejected" && (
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
                      Reject
                    </button>
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      <section className="card p-5 space-y-4 lg:sticky lg:top-20">
        <p className="label">Preview</p>
        <h2 className="font-display text-lg font-semibold text-ink">{title || "Untitled"}</h2>
        <p className="text-sm leading-8 text-ink whitespace-pre-line">
          {segmentsOf(stored).map((seg, i) =>
            "text" in seg ? (
              <span key={i}>{seg.text}</span>
            ) : (
              <span key={i} className="mx-0.5 rounded-md border border-brand/40 bg-brand-tint px-2 py-0.5 text-brand font-medium">
                ({seg.blank}) {answers[seg.blank - 1]}
              </span>
            )
          )}
        </p>
        <div>
          <p className="label mb-2">Word bank</p>
          <div className="flex flex-wrap gap-2">
            {answers.map((a) => (
              <span key={`a-${a}`} className="chip border bg-good-tint text-good border-good/30">{a}</span>
            ))}
            {wordList(extra).map((w) => (
              <span key={`d-${w}`} className="chip border bg-ground text-ink-soft border-line-strong">{w}</span>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-faint">Green: answers. Grey: extra words. Students see them all mixed up.</p>
        </div>
      </section>
    </div>
  );
}
