import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { WelcomeCard } from "@/app/dashboard/StudentHome";
import { MIX_KEYS, MIX_LABELS, questionMixes } from "@/lib/question-mix";
import { MixForm } from "./MixForm";

/** Admin: how many Easy / Medium / Hard questions each kind of round draws. */
export default async function QuestionMixPage() {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");
  const mixes = await questionMixes();

  return (
    <>
      <Link href="/admin" className="inline-block text-sm font-medium text-ink-soft hover:text-brand transition">
        ← Back to dashboard
      </Link>
      <WelcomeCard eyebrow="SETTINGS" title="Question mix">
        How many Easy, Medium and Hard questions each round draws. The round length is the three added up. If a level
        runs short, the gap is filled from questions with no difficulty set, then from the other levels.
      </WelcomeCard>

      <div className="grid gap-4 md:grid-cols-3">
        {MIX_KEYS.map((key) => (
          <MixForm key={key} mixKey={key} title={MIX_LABELS[key].title} detail={MIX_LABELS[key].detail} initial={mixes[key]} />
        ))}
      </div>

      <p className="text-sm text-ink-soft">
        Changes apply to the next round a student starts. Word Duels already under way keep their length.
      </p>
    </>
  );
}
