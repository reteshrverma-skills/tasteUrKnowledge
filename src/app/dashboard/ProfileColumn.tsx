import { getSession } from "@/lib/auth";
import { isSeniorStudent } from "@/lib/student-account";
import { loadSeniorHome } from "./SeniorHome";
import { ProfileCard } from "./StudentHome";

/**
 * A subject page's frame. GCSE and A-Level: the student's profile card on the
 * left (above the page on a phone). Grammar School: the page alone - its
 * profile banner comes from the dashboard layout, the same on every menu.
 */
export async function WithProfileCard({
  children,
}: {
  /** "English" | "Maths" | "Verbal" | "Non-Verbal" */
  subject: string;
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!isSeniorStudent(session)) return <div className="min-w-0">{children}</div>;

  const { card } = await loadSeniorHome(session);
  return (
    <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-6 items-start">
      <ProfileCard {...card} className="lg:sticky lg:top-20" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
