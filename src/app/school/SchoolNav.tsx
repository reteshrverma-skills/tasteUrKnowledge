import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { LogoutButton } from "@/components/LogoutButton";
import { TopNavLink as NavLink } from "@/components/TopNavLink";

/**
 * The bar every School Admin screen shares, styled like the parent's: the
 * school's logo and name on the left; Home, Teachers, Pupils, the admin's
 * initial and Log out on the right. Rendered once by the layout, so it
 * stays in place while the page below it changes.
 */
export function SchoolNav({ initial }: { initial: string }) {
  return (
    <nav className="sticky top-0 z-10 bg-surface border-b border-line">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-4">
        <Link href="/school" aria-label="Home" className="min-w-0">
          <BrandLogo height={56} />
        </Link>
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <NavLink href="/school" label="Home" match="/school" exact>
            <path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5" />
          </NavLink>
          <NavLink href="/school/teachers" label="Teachers" match="/school/teachers">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21a8 8 0 0 1 16 0" />
          </NavLink>
          <NavLink href="/school/pupils" label="Pupils" match="/school/pupils">
            <circle cx="9" cy="8" r="3.5" />
            <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
            <circle cx="16.5" cy="8.5" r="3" />
            <path d="M17 14a5.5 5.5 0 0 1 4.5 6" />
          </NavLink>
          <span
            className="hidden sm:grid mx-2 w-9 h-9 rounded-full bg-brand text-white place-items-center text-sm font-semibold"
            aria-hidden="true"
          >
            {initial}
          </span>
          <LogoutButton className="ml-1 text-sm font-medium text-ink-soft hover:text-poor transition whitespace-nowrap" />
        </div>
      </div>
    </nav>
  );
}
