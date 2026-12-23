import { getSession } from "@/lib/auth";
import { DEFAULT_PROGRAMME, programmeOf } from "@/lib/programme";
import { SeniorHome } from "./SeniorHome";
import { loadGrammarHome } from "./grammar-home";
import { GrammarSubjectColumns } from "./GrammarPanels";
import { resolveStudentId } from "@/lib/student";
import { timeSpent } from "@/lib/time-spent";

/**
 * Home. Grammar School students see their practice subjects; mock tests are
 * under Mock Test (/dashboard/mock-tests). GCSE and A-Level students get
 * their own home.
 */
export default async function DashboardPage() {
  // Middleware handles authentication, so we can safely proceed
  const session = await getSession();
  // Counts only this programme's content: Grammar School, GCSE or A-Level.
  const programme = programmeOf(session);

  // GCSE and A-Level students get their own social-style home.
  if (session?.userType === "STUDENT" && programme !== DEFAULT_PROGRAMME) {
    return <SeniorHome session={session} />;
  }

  const studentId = await resolveStudentId(session);
  const [{ focusTopics, subjects }, time] = await Promise.all([
    loadGrammarHome(session),
    studentId !== null ? timeSpent(studentId) : Promise.resolve(null),
  ]);

  // Stacked full width under the layout's profile banner: the subjects side
  // by side, then each subject's focus topics underneath.
  return (
    <div className="min-h-screen bg-ground">
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 space-y-5">
        <GrammarSubjectColumns subjects={subjects} focusTopics={focusTopics} timeSpent={time} />
      </main>
    </div>
  );
}
