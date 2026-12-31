import Link from "next/link";
import { redirect } from "next/navigation";
import { WelcomeCard } from "@/app/dashboard/StudentHome";
import { getSession } from "@/lib/auth";
import { bankStock, listCounties, listPatterns, loadStages } from "@/lib/internal-structure";
import { CountyPanel } from "./CountyPanel";
import { PatternPanel } from "./PatternPanel";
import { StageEditor } from "./StageEditor";

/**
 * Admin-only: the structure internal tests are made from. Counties follow a
 * pattern; a pattern sets the sets, sections, questions and minutes of every
 * stage (migration 091).
 */
export default async function InternalStructurePage({
  searchParams,
}: {
  searchParams: Promise<{ pattern?: string | string[] }>;
}) {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");

  const { pattern: wanted } = await searchParams;
  const [patterns, counties] = await Promise.all([listPatterns(), listCounties()]);
  const pattern = patterns.find((p) => p.code === wanted) ?? patterns[0];
  const [stages, stock] = pattern
    ? await Promise.all([loadStages(pattern.code), bankStock(pattern.programmeCode)])
    : [[], {}];

  return (
    <>
      <Link href="/admin" className="inline-block text-sm font-medium text-ink-soft hover:text-brand transition">
        ← Back to dashboard
      </Link>
      <WelcomeCard eyebrow="INTERNAL TESTS" title="Test structure">
        The sets, sections, questions and minutes for each stage. Counties with the same test share a pattern. Changes
        apply to tests made afterwards; existing tests stay as they are.
      </WelcomeCard>

      {pattern ? (
        <>
          <div className="grid items-start gap-4 md:grid-cols-2">
            <PatternPanel key={`${pattern.code}|${pattern.name}`} patterns={patterns} current={pattern} />
            <CountyPanel counties={counties} patterns={patterns} currentPattern={pattern.code} />
          </div>
          <StageEditor key={pattern.code} patternCode={pattern.code} patternName={pattern.name} stages={stages} stock={stock} />
        </>
      ) : (
        <div className="card p-6 text-sm text-ink-soft">No patterns yet. Run prisma/sql/091_gs_internal_tests.sql first.</div>
      )}
    </>
  );
}
