import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { TopNavLink as NavLink } from "@/components/TopNavLink";
import { ADMIN_MENU, ProfileMenu } from "@/components/ProfileMenu";

/**
 * The bar every admin screen shares, styled like the parent top bar: brand on
 * the left; Home, Subjects (which leads to Review), Publish, Config Test/Practice (mock, internal, practice and duels), Reported questions, Statistics and the profile
 * menu (every other admin tool, and Log out) on the right.
 *
 * Rendered once by the admin layout, so it stays in place (no flicker) while
 * the page below it changes. NavLink highlights the current item.
 */
export function AdminNav() {
  return (
    <nav className="sticky top-0 z-10 bg-surface border-b border-line">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-4">
        <Link href="/admin" aria-label="Admin home">
          <BrandLogo height={44} />
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          <NavLink href="/admin" label="Home" match="/admin" exact>
            <path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5" />
          </NavLink>
          <NavLink href="/admin/subjects" label="Subjects" match="/admin/subjects" alsoMatch="/admin/review">
            <path d="M4 5.5C6 4.5 9 4.5 12 6c3-1.5 6-1.5 8-.5v13c-2-1-5-1-8 .5-3-1.5-6-1.5-8-.5v-13ZM12 6v13" />
          </NavLink>
          <NavLink href="/admin/publish" label="Publish" match="/admin/publish">
            <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
          </NavLink>
          <NavLink
            href="/admin/config"
            label="Config Test/Practice"
            match="/admin/config"
            alsoMatch={["/admin/mock-tests", "/admin/internal-tests"]}
          >
            <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
            <circle cx="15" cy="7" r="2" />
            <circle cx="9" cy="17" r="2" />
          </NavLink>
          <NavLink href="/admin/reported-questions" label="Reported questions" match="/admin/reported-questions">
            <path d="M6 21V4M6 4.5h12l-2.5 4 2.5 4H6" />
          </NavLink>
          <NavLink href="/admin/statistics" label="Statistics" match="/admin/statistics">
            <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
          </NavLink>
          <span className="ml-2">
            <ProfileMenu initial="A" items={ADMIN_MENU} />
          </span>
        </div>
      </div>
    </nav>
  );
}
