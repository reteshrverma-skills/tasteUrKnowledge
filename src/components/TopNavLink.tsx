"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ACCENTS = {
  warm: { base: "text-warm bg-warm-tint", active: "border-warm", idle: "hover:border-warm/50" },
  blue: { base: "text-explorer bg-explorer-tint", active: "border-explorer", idle: "hover:border-explorer/50" },
};

/**
 * One item of a top bar (student, parent). The bars live in layouts and stay
 * mounted between pages, so the active item is worked out here from the
 * address: `match` is a path prefix, or the exact path when `exact` is set;
 * `alsoMatch` is a further path prefix, or several, that highlights it too.
 * Leave `match` out for an item that is never highlighted.
 * `accent` gives an item its own colour so it stands out: warm (the duels) or
 * blue (Clock).
 * `disabled` shows the item greyed out and not clickable.
 */
export function TopNavLink({
  href,
  label,
  match,
  exact = false,
  alsoMatch,
  accent,
  disabled = false,
  children,
}: {
  href: string;
  label: string;
  match?: string;
  alsoMatch?: string | string[];
  exact?: boolean;
  accent?: keyof typeof ACCENTS;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const active =
    (match !== undefined && (exact ? pathname === match : pathname.startsWith(match))) ||
    (alsoMatch !== undefined && [alsoMatch].flat().some((prefix) => pathname.startsWith(prefix)));
  const content = (
    <>
      <svg
        viewBox="0 0 24 24"
        className="w-5 h-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {children}
      </svg>
      <span className="hidden sm:block">{label}</span>
    </>
  );

  if (disabled) {
    return (
      <span
        role="link"
        aria-disabled="true"
        aria-label={label}
        title={`${label} is not available at the moment`}
        className="flex flex-col items-center px-2 sm:px-3 py-1 text-[11px] font-medium border-b-2 border-transparent text-ink-soft opacity-40 cursor-not-allowed"
      >
        {content}
      </span>
    );
  }

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex flex-col items-center px-2 sm:px-3 py-1 text-[11px] font-medium border-b-2 transition ${
        accent
          ? `rounded-t-lg ${ACCENTS[accent].base} ${active ? `${ACCENTS[accent].active} font-semibold` : `border-transparent ${ACCENTS[accent].idle}`}`
          : active
          ? "border-ink text-ink"
          : "border-transparent text-ink-soft hover:text-ink"
      }`}
    >
      {content}
    </Link>
  );
}
