import { SchoolBranding } from "@/components/SchoolBranding";
import { getSession } from "@/lib/auth";
import { isSeniorStudent } from "@/lib/student-account";
import { StudentTopBar } from "./TopBar";
import { BannerSlot } from "./BannerSlot";
import { loadGrammarCard } from "./grammar-home";
import { ProfileBanner } from "./StudentHome";

/**
 * The top bar is rendered here, not in each page, so it stays on screen while
 * the page below it loads - clicking a menu item no longer flickers.
 *
 * So is the Grammar School profile banner: a layout is not re-rendered when
 * moving between its pages, so the banner's counts are read once on entering
 * the dashboard (and again on coming back from a quiz), not on every click.
 */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  const card = session && !isSeniorStudent(session) ? await loadGrammarCard(session) : null;

  return (
    <SchoolBranding>
      <StudentTopBar />
      {card && (
        <BannerSlot>
          <ProfileBanner {...card} />
        </BannerSlot>
      )}
      {children}
    </SchoolBranding>
  );
}
