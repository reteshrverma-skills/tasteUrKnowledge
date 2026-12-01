import { getSession } from "@/lib/auth";
import { ProfileBanner } from "@/app/dashboard/StudentHome";
import { ParentNav } from "./ParentNav";
import { loadParentCard } from "./parent-home";

/**
 * The parent top bar and profile banner are rendered here, not in each page,
 * so they stay on screen while the page below loads - clicking a menu item
 * does not flicker or reload them. Laid out like the Grammar School student
 * screens: bar, banner across the top, the page full width below.
 */
export default async function ParentLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  const card = session?.userType === "PARENT" ? await loadParentCard(session) : null;

  return (
    <>
      <ParentNav />
      {card && (
        <div className="bg-ground">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-6">
            <ProfileBanner {...card} />
          </div>
        </div>
      )}
      {children}
    </>
  );
}
