import { SchoolBranding } from "@/components/SchoolBranding";
import { ProfileBanner } from "@/app/dashboard/StudentHome";
import { SchoolNav } from "./SchoolNav";
import { loadSchoolCard } from "./school-home";

/**
 * The School Admin's top bar and profile banner, laid out like the parent's.
 * Rendered here, not in each page, so they stay on screen while the page
 * below loads.
 */
export default async function SchoolLayout({ children }: { children: React.ReactNode }) {
  const card = await loadSchoolCard();

  return (
    <SchoolBranding>
      <SchoolNav initial={(card?.name || "S").charAt(0).toUpperCase()} />
      {card && (
        <div className="bg-ground">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-6">
            <ProfileBanner {...card} />
          </div>
        </div>
      )}
      {children}
    </SchoolBranding>
  );
}
