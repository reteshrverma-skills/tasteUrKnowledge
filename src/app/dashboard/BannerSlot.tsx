"use client";

import { usePathname } from "next/navigation";

/** Grammar School pages that show the profile banner across the top. */
function showsBanner(path: string): boolean {
  if (
    ["/dashboard", "/dashboard/mock-tests", "/dashboard/progress", "/dashboard/review", "/dashboard/stories", "/dashboard/word-duel", "/dashboard/maths-duel", "/dashboard/clock"].includes(
      path
    )
  )
    return true;
  // A subject's own page, not its answer sheets underneath.
  return /^\/dashboard\/subject\/[^/]+\/?$/.test(path);
}

/**
 * Holds the profile banner the dashboard layout rendered. The layout is not
 * re-rendered when moving between menus, so the banner stays put (no reload,
 * no flicker); this only decides whether the current page shows it.
 */
export function BannerSlot({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (!showsBanner(path)) return null;
  return (
    <div className="bg-ground">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-6">{children}</div>
    </div>
  );
}
