import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { WelcomeCard } from "@/app/dashboard/StudentHome";
import { reviewerLists } from "@/lib/reviewers";
import { ReviewerSwitch } from "./ReviewerSwitch";

/** Admin: which student logins are Reviewers, and turning the switch on for more. */
export default async function ReviewersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");
  const { q = "" } = await searchParams;
  const { reviewers, matches } = await reviewerLists(programmeOf(session), q);

  return (
    <>
      <Link href="/admin" className="inline-block text-sm font-medium text-ink-soft hover:text-brand transition">
        ← Back to dashboard
      </Link>
      <WelcomeCard eyebrow="ACCOUNTS" title="Reviewers">
        A Reviewer is a student login for testing content before it goes live. It works like any student, but opens
        every stage and also sees English comprehensions, Non-Verbal questions and Story Cloze stories that are not
        approved yet. Word Duel stays approved-only. A change takes effect within half a minute.
      </WelcomeCard>

      <section className="card p-5 space-y-3">
        <h2 className="font-display text-lg font-semibold text-ink">Current Reviewers ({reviewers.length})</h2>
        {reviewers.length === 0 ? (
          <p className="text-sm text-ink-soft">No Reviewers yet. Find a student below to add one.</p>
        ) : (
          <ul className="divide-y divide-line">
            {reviewers.map((r) => (
              <ReviewerSwitch key={r.id} row={r} />
            ))}
          </ul>
        )}
      </section>

      <section className="card p-5 space-y-3">
        <h2 className="font-display text-lg font-semibold text-ink">Add a Reviewer</h2>
        <form action="/admin/reviewers" method="get" className="flex flex-wrap gap-2">
          <input
            name="q"
            defaultValue={q}
            placeholder="Student name, nickname or user ID"
            className="field w-72"
            minLength={2}
          />
          <button type="submit" className="btn-quiet px-4 py-2 text-sm">
            Search
          </button>
        </form>
        {q.trim().length >= 2 &&
          (matches.length === 0 ? (
            <p className="text-sm text-ink-soft">No students match &ldquo;{q}&rdquo;.</p>
          ) : (
            <ul className="divide-y divide-line">
              {matches.map((r) => (
                <ReviewerSwitch key={r.id} row={r} />
              ))}
            </ul>
          ))}
      </section>
    </>
  );
}
