import { redirect } from "next/navigation";
import { WelcomeCard } from "@/app/dashboard/StudentHome";
import { getSession } from "@/lib/auth";
import { latestRules } from "@/lib/maths-duel-rules";
import { RulesForm } from "./RulesForm";

/** Admin: how many of each question a Maths Duel asks, and each stage's ranges and times. */
export default async function MathsDuelConfigPage() {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");
  const { version, rules } = await latestRules();

  return (
    <>
      <WelcomeCard eyebrow="CONFIG TEST/PRACTICE" title="Maths Duel">
        How many of each question a duel asks, and how hard and how long each stage is. Changes apply to new duels;
        duels already started keep their settings.
      </WelcomeCard>
      <RulesForm initial={rules} version={version} />
    </>
  );
}
