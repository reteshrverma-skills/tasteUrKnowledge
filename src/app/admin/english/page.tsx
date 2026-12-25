"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { WelcomeCard } from "@/app/dashboard/StudentHome";
import { difficultyStyle } from "@/lib/level-style";

interface Question {
  id: number;
  topic: string | null;
  quest: string | null;
  optionA: string | null;
  optionB: string | null;
  optionC: string | null;
  optionD: string | null;
  optionE: string | null;
  ansChoice: string | null;
  typeOfQuestion: string | null;
}

interface Passage {
  id: number;
  label: string | null;
  compStory: string | null;
  yearName: string | null;
  subjectName: string | null;
  stage: string | null;
  approvedByAdmin: boolean | null;
  approvedByAdminDate: string | null;
  /** N draft, A approved, P published (students see P only), R rejected by Return on the Publish page (migration 085). */
  status: string;
  /** Why it was rejected (Return on the Publish page). */
  statusReason: string | null;
  questions: Question[];
}

type PassageStatus = "draft" | "rejected" | "approved" | "published";

const PASSAGE_LETTER: Record<string, PassageStatus> = { N: "draft", R: "rejected", A: "approved", P: "published" };
const statusOf = (p: Passage): PassageStatus => PASSAGE_LETTER[p.status] ?? "draft";

interface QuestionDraft {
  quest: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  optionE: string;
  ansChoice: string;
  topic: string;
  typeOfQuestion: string;
}

// The difficulty ladder, in teaching order. Kept here rather than imported
// from lib/student, which pulls the database client into the browser bundle.
const LEVELS = ["Starter", "Explorer", "Navigator", "Challenger", "Master"];

// E is offered but optional; A-D stay required.
const OPTIONS = ["A", "B", "C", "D", "E"] as const;
const REQUIRED_OPTIONS = ["A", "B", "C", "D"] as const;

function emptyQuestion(): QuestionDraft {
  return {
    quest: "",
    optionA: "",
    optionB: "",
    optionC: "",
    optionD: "",
    optionE: "",
    ansChoice: "A",
    topic: "",
    typeOfQuestion: "",
  };
}

function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

async function readError(response: Response, fallback: string) {
  try {
    const data = await response.json();
    return data.error || fallback;
  } catch {
    return fallback;
  }
}

/** Every year's comprehensions; the page narrows them by level. */
async function fetchPassages(): Promise<Passage[]> {
  const response = await fetch("/api/admin/english");
  if (!response.ok) throw new Error("Failed to load passages");
  return response.json();
}

const inputClass =
  "w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand focus:outline-none";

/** One question's inputs, shared by the new-passage form and the add form. */
function QuestionFields({
  value,
  position,
  onChange,
  onRemove,
}: {
  value: QuestionDraft;
  position: number;
  onChange: (next: QuestionDraft) => void;
  onRemove?: () => void;
}) {
  return (
    <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
      <div className="flex justify-between items-center mb-3">
        <span className="font-semibold text-ink-soft">Question {position}</span>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="text-sm text-red-600 hover:text-red-700 font-medium"
          >
            Remove
          </button>
        )}
      </div>

      <textarea
        value={value.quest}
        onChange={(e) => onChange({ ...value, quest: e.target.value })}
        required
        rows={2}
        className={`${inputClass} mb-3`}
        placeholder="e.g., Why did Maya decide to keep the letter?"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {OPTIONS.map((letter) => {
          const key = `option${letter}` as keyof QuestionDraft;
          return (
            <div key={letter}>
              <label className="block text-xs font-medium text-ink-soft mb-1">
                Option {letter}
              </label>
              <input
                type="text"
                value={value[key]}
                onChange={(e) => onChange({ ...value, [key]: e.target.value })}
                required={REQUIRED_OPTIONS.includes(
                  letter as (typeof REQUIRED_OPTIONS)[number]
                )}
                className={inputClass}
                placeholder={letter === "E" ? "Optional" : undefined}
              />
            </div>
          );
        })}
      </div>

      <div className="mt-3">
        <label className="block text-xs font-medium text-ink-soft mb-1">
          Correct answer
        </label>
        <div className="flex gap-4">
          {OPTIONS.map((letter) => (
            <label key={letter} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                checked={value.ansChoice === letter}
                onChange={() => onChange({ ...value, ansChoice: letter })}
                className="accent-brand"
              />
              {letter}
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

/** An existing passage: read its story, edit it, and manage its questions. */
function PassageCard({
  passage,
  onRefresh,
  onError,
}: {
  passage: Passage;
  onRefresh: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(passage.label ?? "");
  const [editStory, setEditStory] = useState(passage.compStory ?? "");
  const [draft, setDraft] = useState<QuestionDraft | null>(null);
  const [busy, setBusy] = useState(false);

  const startEditing = () => {
    setEditTitle(passage.label ?? "");
    setEditStory(passage.compStory ?? "");
    setEditing(true);
    setExpanded(true);
  };

  const saveEdits = async () => {
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/comps/${passage.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: editTitle, story: editStory }),
      });
      if (!response.ok) {
        throw new Error(await readError(response, "Failed to save passage"));
      }
      setEditing(false);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to save passage");
    } finally {
      setBusy(false);
    }
  };

  /**
   * Approve, or send back to draft. Publishing (showing it to students) and
   * returning a published passage happen on the Publish page.
   */
  const setApproval = async (change: { approved: boolean }) => {
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/comps/${passage.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
      });
      if (!response.ok) {
        throw new Error(await readError(response, "Failed to update approval"));
      }
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to update approval");
    } finally {
      setBusy(false);
    }
  };

  const deletePassage = async () => {
    if (
      !confirm(
        `Delete "${passage.label}" and its ${passage.questions.length} question(s)?`
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/comps/${passage.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(await readError(response, "Failed to delete passage"));
      }
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to delete passage");
    } finally {
      setBusy(false);
    }
  };

  const addQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;

    setBusy(true);
    try {
      const response = await fetch(
        `/api/admin/comps/${passage.id}/questions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        }
      );
      if (!response.ok) {
        throw new Error(await readError(response, "Failed to add question"));
      }
      setDraft(null);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to add question");
    } finally {
      setBusy(false);
    }
  };

  const deleteQuestion = async (id: number) => {
    if (!confirm("Delete this question?")) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/comps/${passage.id}/questions/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(await readError(response, "Failed to delete question"));
      }
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to delete question");
    } finally {
      setBusy(false);
    }
  };

  const status = statusOf(passage);
  const approved = status === "approved";
  const published = status === "published";

  return (
    <li className="py-3">
      {/* Laid out like a Story Cloze row: title and details, Preview, status. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="min-w-0">
          <button
            type="button"
            onClick={() => setExpanded((open) => !open)}
            className="font-medium text-ink hover:text-brand text-left"
          >
            {passage.label}
          </button>
          <span className="ml-2 text-xs text-ink-faint">
            ID {passage.id} · {passage.yearName ?? "No year"} · {passage.stage ?? "No level"} ·{" "}
            {passage.questions.length} question{passage.questions.length === 1 ? "" : "s"} ·{" "}
            {countWords(passage.compStory ?? "")} words
            {!passage.compStory && <span className="text-poor font-medium"> · story missing</span>}
          </span>
        </span>
        <span className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded((open) => !open)}
            className="btn-quiet px-3 py-1 text-xs"
            aria-expanded={expanded}
          >
            {expanded ? "Hide preview" : "Preview"}
          </button>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              published ? "bg-good text-white" : approved ? "bg-good-tint text-good" : "bg-fair-tint text-fair"
            }`}
          >
            {published ? "Published" : approved ? "Approved" : status === "rejected" ? "Rejected" : "Draft"}
          </span>
        </span>
      </div>

      {expanded && (
        <div className="mt-3 rounded-xl border border-line bg-ground/50 p-4 space-y-4">
          {editing ? (
            <div className="space-y-3">
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className={inputClass}
              />
              <textarea
                value={editStory}
                onChange={(e) => setEditStory(e.target.value)}
                rows={10}
                className={inputClass}
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={saveEdits}
                  disabled={busy}
                  className="btn-primary px-4 py-2 text-sm"
                >
                  {busy ? "Saving..." : "Save changes"}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="btn-quiet px-4 py-2 text-sm"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-sm leading-7 text-ink whitespace-pre-line">
                {passage.compStory || "No story added yet."}
              </p>
            </div>
          )}

          <div className="rounded-lg border border-line bg-surface divide-y divide-line">
            {passage.questions.length === 0 ? (
              <p className="p-4 text-sm text-ink-soft">No questions yet.</p>
            ) : (
              passage.questions.map((question, index) => (
                <div key={question.id} className="p-3 flex justify-between gap-4">
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-ink">
                      Q{index + 1}. {question.quest}
                    </p>
                    <div className="text-sm text-ink-soft mt-1 grid grid-cols-1 md:grid-cols-2 gap-x-6">
                      <p>A: {question.optionA}</p>
                      <p>B: {question.optionB}</p>
                      <p>C: {question.optionC}</p>
                      <p>D: {question.optionD}</p>
                      {question.optionE && <p>E: {question.optionE}</p>}
                    </div>
                    <p className="text-sm font-semibold text-good mt-1">
                      Correct: {question.ansChoice}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteQuestion(question.id)}
                    disabled={busy}
                    className="text-sm text-poor hover:underline font-medium flex-shrink-0 disabled:opacity-50"
                  >
                    Delete
                  </button>
                </div>
              ))
            )}
          </div>

          {draft ? (
            <form onSubmit={addQuestion} className="space-y-3">
              <QuestionFields
                value={draft}
                position={passage.questions.length + 1}
                onChange={setDraft}
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="bg-brand text-white px-4 py-2 rounded-lg hover:bg-brand-hover disabled:opacity-50"
                >
                  {busy ? "Adding..." : "Add question"}
                </button>
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="bg-gray-200 text-ink-soft px-4 py-2 rounded-lg hover:bg-gray-300"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setDraft(emptyQuestion())}
              className="text-sm text-brand hover:underline font-medium"
            >
              + Add a question to this passage
            </button>
          )}

          {!editing && (
            <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
              {status === "rejected" && passage.statusReason && (
                <p className="w-full text-sm text-poor whitespace-pre-line">Rejected: {passage.statusReason}</p>
              )}
              {published ? (
                <span className="text-sm text-ink-soft">Published - return it from the Publish page to change its status.</span>
              ) : approved ? (
                <button type="button" onClick={() => setApproval({ approved: false })} disabled={busy} className="btn-quiet px-4 py-2 text-sm">
                  Back to draft
                </button>
              ) : (
                <button type="button" onClick={() => setApproval({ approved: true })} disabled={busy} className="btn-primary px-4 py-2 text-sm">
                  Approve
                </button>
              )}
              <button type="button" onClick={startEditing} disabled={busy} className="btn-quiet px-4 py-2 text-sm">
                Edit
              </button>
              <button
                type="button"
                onClick={deletePassage}
                disabled={busy}
                className="rounded-lg border border-poor/40 px-4 py-2 text-sm font-medium text-poor hover:bg-poor-tint disabled:opacity-50"
              >
                Delete
              </button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

export default function EnglishAdminPage() {
  const [passages, setPassages] = useState<Passage[]>([]);
  const [loadingPassages, setLoadingPassages] = useState(true);
  const [error, setError] = useState("");

  // The level whose passages are listed, picked from the chips at the top,
  // and which of them: awaiting approval (Draft), Approved, or Published.
  const [level, setLevel] = useState(LEVELS[0]);
  const [status, setStatus] = useState<PassageStatus>("draft");

  useEffect(() => {
    let active = true;

    fetchPassages()
      .then((data) => {
        if (active) setPassages(data);
      })
      .catch(() => {
        if (active) setError("Failed to load passages");
      })
      .finally(() => {
        if (active) setLoadingPassages(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const refreshPassages = async () => {
    try {
      setPassages(await fetchPassages());
    } catch {
      setError("Failed to load passages");
    }
  };

  const matchesStatus = (p: Passage) => statusOf(p) === status;
  const atLevel = (p: Passage, l: string) => p.stage?.toLowerCase() === l.toLowerCase();
  // Counts like Story Cloze: each stage's total (draft + approved), each status within the chosen stage.
  const stageCount = (l: string) => passages.filter((p) => atLevel(p, l)).length;
  const statusCount = (s: PassageStatus) => passages.filter((p) => atLevel(p, level) && statusOf(p) === s).length;
  const levelPassages = passages.filter((p) => atLevel(p, level) && matchesStatus(p));

  return (
    <>
      <Link href="/admin/subjects" className="inline-block text-sm font-medium text-ink-soft hover:text-brand transition">
        ← Subjects
      </Link>
      <WelcomeCard eyebrow="CONTENT" title="English Comprehension">
        Add year-wise comprehension stories with their questions in one go.
      </WelcomeCard>

      <div className="space-y-6">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        {/* Laid out like the Story Cloze list: stages with counts and Generate on
            the first row, Draft / Approved with counts on the second. */}
        <div className="card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {LEVELS.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLevel(l)}
                  aria-pressed={l === level}
                  className={`chip chip-lg border transition ${
                    l === level
                      ? "bg-brand text-white border-brand shadow-sm"
                      : `${difficultyStyle(l)} hover:brightness-[0.97]`
                  }`}
                >
                  {l}
                  {!loadingPassages && <span className="ml-1 tabular">({stageCount(l)})</span>}
                </button>
              ))}
            </div>
            <Link
              href="/admin/english/generate"
              className="btn-primary px-4 py-2 text-sm whitespace-nowrap"
              title="Draft a new passage with Claude; it is saved unapproved"
            >
              + Generate with Claude
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {([
              ["draft", "Draft"],
              ["approved", "Approved"],
              ["published", "Published"],
              ["rejected", "Rejected"],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatus(key)}
                aria-pressed={status === key}
                className={`chip chip-lg border transition ${
                  status === key ? "bg-brand text-white border-brand" : "bg-surface text-ink border-line-strong hover:border-brand"
                }`}
              >
                {label}
                {!loadingPassages && <span className="ml-1 tabular">({statusCount(key)})</span>}
              </button>
            ))}
          </div>
        </div>

        {/* Existing passages at the selected level, all years */}
        <div className="card p-5">
          {loadingPassages ? (
            <p className="text-sm text-ink-soft">Loading...</p>
          ) : levelPassages.length === 0 ? (
            <p className="text-sm text-ink-soft">
              No {status} {level} passages.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {levelPassages.map((passage) => (
                <PassageCard
                  key={passage.id}
                  passage={passage}
                  onRefresh={refreshPassages}
                  onError={setError}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
