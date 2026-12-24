import Link from "next/link";
import { LEVEL_STAGES } from "@/lib/level-style";

/**
 * One icon per rung of the difficulty ladder: a sprout to start, a compass to
 * explore, a map to navigate, a trophy to challenge, a brain to master.
 *
 * Inline SVG outlines drawn in `currentColor`, so each icon takes the colour
 * of the chip it sits in and follows the active/inactive state with it.
 */
const PATHS: Record<string, React.ReactNode> = {
  starter: (
    <>
      <path d="M7 20h10" />
      <path d="M10 20c5.5-2.5.8-6.4 3-10" />
      <path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z" />
      <path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z" />
    </>
  ),
  explorer: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z" />
    </>
  ),
  navigator: (
    <>
      <path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z" />
      <path d="M15 5.764v15" />
      <path d="M9 3.236v15" />
    </>
  ),
  challenger: (
    <>
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
      <path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
      <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </>
  ),
  master: (
    <>
      <path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z" />
      <path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z" />
      <path d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4" />
      <path d="M17.599 6.5a3 3 0 0 0 .399-1.375" />
      <path d="M6.003 5.125A3 3 0 0 0 6.401 6.5" />
      <path d="M3.477 10.896a4 4 0 0 1 .585-.396" />
      <path d="M19.938 10.5a4 4 0 0 1 .585.396" />
      <path d="M6 18a4 4 0 0 1-1.967-.516" />
      <path d="M19.967 17.484A4 4 0 0 1 18 18" />
    </>
  ),
};

export function LevelIcon({
  level,
  className = "w-4 h-4",
}: {
  level: string;
  className?: string;
}) {
  const paths = PATHS[level.toLowerCase()];
  if (!paths) return null;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {paths}
    </svg>
  );
}

/**
 * A level button's contents: its icon, its name, and its stage below the name.
 *
 * The text has a fixed width, wide enough for "Challenger", so every level
 * button comes out the same size. With a count, the name reads "Starter (61)"
 * and the text is wider to fit it.
 */
export function LevelLabel({ level, count }: { level: string; count?: number }) {
  const stage = LEVEL_STAGES[level.toLowerCase()];

  return (
    <>
      <LevelIcon level={level} />
      <span className={`flex ${count === undefined ? "w-[4.75rem]" : "w-[7.25rem]"} flex-col text-center leading-tight`}>
        <span className="whitespace-nowrap">
          {level}
          {count !== undefined && <span className="tabular"> ({count.toLocaleString()})</span>}
        </span>
        {stage && <span className="text-[0.6875rem] font-medium">{stage}</span>}
      </span>
    </>
  );
}

/**
 * One stage to pick: the stage button (icon, name, year group) with a
 * matching small box under it saying how many it holds, e.g. "5,422 questions".
 * The whole pair is one link.
 */
export function LevelChoice({
  level,
  href,
  active,
  tone,
  count,
  unit,
}: {
  level: string;
  href: string;
  active: boolean;
  /** The stage's colours when not chosen, e.g. difficultyStyle(level). */
  tone: string;
  count: number;
  /** What is counted, plural: "questions", "comprehensions", "stories". */
  unit: string;
}) {
  const look = active ? "bg-brand text-white border-brand shadow-sm" : `${tone} group-hover:brightness-[0.97]`;
  return (
    <Link href={href} aria-current={active ? "true" : undefined} className="group flex flex-col gap-1">
      <span className={`chip chip-lg border transition inline-flex items-center gap-1.5 ${look}`}>
        <LevelLabel level={level} />
      </span>
      <span className={`rounded-lg border px-2 py-0.5 text-center text-xs font-semibold tabular transition ${look}`}>
        {count.toLocaleString()} {unit}
      </span>
    </Link>
  );
}
