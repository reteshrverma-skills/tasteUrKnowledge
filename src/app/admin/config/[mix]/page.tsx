import { notFound, redirect } from "next/navigation";
import { WelcomeCard } from "@/app/dashboard/StudentHome";
import { getSession } from "@/lib/auth";
import { MIX_LABELS, questionMix, type MixKey } from "@/lib/question-mix";
import { MixForm } from "../MixForm";

const PAGES = new Map<string, { key: MixKey; note: string }>([
  ["practice", { key: "practice", note: "Changes apply to the next round a student starts." }],
  ["mixed", { key: "mixed", note: "Changes apply to the next round a student starts." }],
  ["word-duel", { key: "duel", note: "Changes apply to new duels. Word Duels already under way keep their length." }],
]);

/** Admin: how many Easy / Medium / Hard questions one kind of round draws. */
export default async function MixPage({ params }: { params: Promise<{ mix: string }> }) {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");
  const page = PAGES.get((await params).mix);
  if (!page) notFound();
  const { title, detail } = MIX_LABELS[page.key];

  return (
    <>
      <WelcomeCard eyebrow="CONFIG TEST/PRACTICE" title={title}>
        How many Easy, Medium and Hard questions each round draws. The round length is the three added up. If a level
        runs short, the gap is filled from questions with no difficulty set, then from the other levels.
      </WelcomeCard>
      <div className="max-w-md">
        <MixForm key={page.key} mixKey={page.key} title={title} detail={detail} initial={await questionMix(page.key)} />
      </div>
      <p className="text-sm text-ink-soft">{page.note}</p>
    </>
  );
}
