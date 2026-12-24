import Link from "next/link";
import type { ProfileCardData } from "./grammar-home";

/**
 * The social-style student home shared by every programme: a top bar, a
 * profile card on the left, the feed in the middle and side panels on the
 * right. Grammar School (page.tsx) and GCSE / A-Level (SeniorHome.tsx) fill
 * it with their own content.
 */

export function StudentHomeShell({
  name,
  subtitle,
  userId,
  stats,
  left,
  feed,
  side,
}: {
  name: string;
  /** e.g. "Grammar School 11+ student" or the pupil's school. */
  subtitle: string;
  userId: string;
  stats: ProfileCardData["stats"];
  /** Panels under the profile card, e.g. the focus topics. */
  left?: React.ReactNode;
  feed: React.ReactNode;
  side: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-ground">

      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)_300px] items-start">
        {/* Left: profile card, and any panels under it. */}
        <div className="space-y-4 lg:sticky lg:top-20">
          <ProfileCard name={name} subtitle={subtitle} userId={userId} stats={stats} className="" />
          {left}
        </div>

        {/* Middle: the feed. */}
        <section id="feed" className="space-y-4 min-w-0">
          {feed}
        </section>

        {/* Right: side panels. */}
        <aside id="side" className="space-y-4 lg:sticky lg:top-20 scroll-mt-20">
          {side}
        </aside>
      </main>
    </div>
  );
}

/**
 * The student's card: banner, initial, name, school or programme, user ID and
 * a few counts. On the home page and beside every subject page.
 */
export function ProfileCard({
  name,
  subtitle,
  userId,
  stats,
  className = "lg:sticky lg:top-20",
}: ProfileCardData & { className?: string }) {
  return (
    <aside className={`card overflow-hidden ${className}`}>
      <div className="h-16 bg-gradient-to-r from-brand to-login-teal" />
      <div className="px-4 pb-4 -mt-8 text-center">
        <span className="mx-auto w-16 h-16 rounded-full border-4 border-surface bg-brand text-white grid place-items-center font-display text-2xl font-semibold">
          {name.charAt(0).toUpperCase()}
        </span>
        <p className="mt-2 font-display text-lg font-semibold text-ink">{name}</p>
        <p className="text-sm text-ink-soft">{subtitle}</p>
        <p className="text-xs text-ink-faint mt-0.5">@{userId}</p>
      </div>
      <dl className="border-t border-line px-4 py-3 text-sm space-y-2">
        {stats.map((stat) => (
          <div key={stat.label} className="flex items-center justify-between gap-3">
            <dt className={stat.highlight ? "font-medium text-poor" : "text-ink-soft"}>{stat.label}</dt>
            <dd
              className={`font-semibold tabular ${
                stat.highlight ? "rounded-full bg-poor-tint px-2 text-poor" : "text-brand"
              }`}
            >
              {stat.value}
              {stat.detail && <span className="ml-1.5 text-xs font-normal text-ink-faint">{stat.detail}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}

/**
 * The profile card laid out wide: initial, name and ID on the left, the
 * counts as tiles across the rest. Used where it spans the whole page.
 */
/** "Nayasha Verma" -> "Nayasha", for the greeting; up to 12 letters. */
function firstName(name: string): string {
  const first = name.trim().split(/\s+/)[0] || "there";
  return first.length > 12 ? `${first.slice(0, 12)}…` : first;
}

export function ProfileBanner({ name, subtitle, userId, stats }: ProfileCardData) {
  return (
    <section className="card overflow-hidden flex flex-col md:flex-row">
      <div className="flex items-center gap-4 px-5 py-4 bg-gradient-to-r from-brand to-login-teal text-white md:min-w-[300px]">
        <span className="w-16 h-16 shrink-0 rounded-full border-4 border-white/30 bg-brand grid place-items-center font-display text-2xl font-semibold">
          {name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="font-display text-lg font-semibold truncate">{name}</p>
          <p className="text-sm text-white/85">{subtitle}</p>
          <p className="text-xs text-white/70 mt-0.5">@{userId}</p>
        </div>
        {/* The boy waves (gif); the speech bubble is drawn here so it fits the name.
            Negative margins keep the banner as tall as the name block. */}
        <span className="ml-auto -my-4 flex shrink-0 items-start">
          {/* eslint-disable-next-line @next/next/no-img-element -- animated gif, no optimisation wanted */}
          <img src="/welcome.gif" alt="" width={110} height={96} className="h-24 w-[110px]" />
          <span className="welcome-pop relative -ml-7 mt-1.5 flex flex-col items-center rounded-[1.25rem] border-2 border-[#1d4ed8] bg-white px-4 py-1.5 font-display font-bold leading-tight text-[#0b3aa4] shadow-sm">
            <span className="text-sm">Hi</span>
            <span className="whitespace-nowrap text-base">{firstName(name)}!</span>
            <span
              aria-hidden
              className="absolute -left-1.5 bottom-3 h-3 w-3 rotate-45 border-b-2 border-l-2 border-[#1d4ed8] bg-white"
            />
          </span>
        </span>
      </div>
      <dl
        className={`flex-1 grid grid-cols-2 gap-3 p-4 ${
          stats.length === 5
            ? "sm:grid-cols-3 lg:grid-cols-5"
            : stats.length === 3
            ? "sm:grid-cols-3"
            : stats.length === 2
            ? "sm:grid-cols-2"
            : "sm:grid-cols-4"
        }`}
      >
        {stats.map((stat) => (
          <div
            key={stat.label}
            className={`rounded-lg px-3 py-2.5 ${stat.highlight ? "bg-poor-tint" : "bg-ground"}`}
          >
            <dt className={`text-xs ${stat.highlight ? "font-medium text-poor" : "text-ink-soft"}`}>
              {stat.label}
            </dt>
            <dd className={`mt-0.5 font-display text-xl font-semibold tabular ${stat.highlight ? "text-poor" : "text-brand"}`}>
              {stat.value}
            </dd>
            {stat.detail && <dd className="text-xs text-ink-soft tabular">{stat.detail}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}

/** The greeting card at the top of the feed. */
export function WelcomeCard({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="card p-5">
      <p className="text-xs font-semibold tracking-wide text-login-teal">{eyebrow}</p>
      <h2 className="mt-1 font-display text-xl font-semibold text-ink">{title}</h2>
      <p className="mt-1.5 text-sm text-ink-soft">{children}</p>
    </div>
  );
}

/**
 * The heading card at the top of a subject page, in the same style as the
 * home page's greeting card. The chosen level shows beside the subject name.
 */
export function SubjectHeader({
  title,
  level,
  className = "mb-6",
  back,
  stages,
  children,
}: {
  title: string;
  level?: string | null;
  className?: string;
  /** A back link (e.g. "← Home"), shown just above the card. */
  back?: React.ReactNode;
  /** The stage picker, centred inside the card; the how-it-works text is then not shown. */
  stages?: React.ReactNode;
  children: React.ReactNode;
}) {
  const heading = (
    <>
      <h1 className="flex flex-wrap items-center gap-2 font-display text-xl font-semibold text-ink">
        {title}
        {level && (
          <span className="rounded-full bg-brand-tint px-2.5 py-0.5 text-sm font-bold text-brand">
            {level}
          </span>
        )}
      </h1>
    </>
  );
  return (
    <>
      {back && <div className="mb-3">{back}</div>}
      {stages ? (
        // Title on the left, the stages centred in the card (the empty third
        // column balances the first). The how-it-works line is left out here.
        <header className={`card p-5 flex flex-col gap-4 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center lg:gap-6 ${className}`}>
          <div className="min-w-0">{heading}</div>
          <nav className="flex flex-wrap justify-center gap-2" aria-label="Stage">
            {stages}
          </nav>
          <span aria-hidden="true" />
        </header>
      ) : (
        <header className={`card p-5 flex flex-col gap-2 md:flex-row md:items-center md:justify-between md:gap-6 ${className}`}>
          <div className="shrink-0">{heading}</div>
          {/* The how-it-works line sits on the right on wider screens. */}
          <p className="text-sm text-ink-soft md:text-right lg:whitespace-nowrap">{children}</p>
        </header>
      )}
    </>
  );
}

/** "Your subjects" heading; the Subjects button in the top bar jumps here. */
export function SubjectsHeading() {
  return (
    <h3 id="subjects" className="pt-1 text-sm font-semibold text-ink-soft scroll-mt-20">
      Your subjects
    </h3>
  );
}

/** One subject as a feed post. With no href the subject is "coming soon". */
export function SubjectPost({
  name,
  blurb,
  detail,
  extra,
  tile,
  mark,
  href,
  board,
}: {
  name: string;
  blurb: string;
  /** The awarding organisation chosen on My Profile, e.g. "AQA · 7357". */
  board?: string;
  /** e.g. "1,240 questions"; ignored while the subject is coming soon. */
  detail?: string;
  /** A second count with its own label, e.g. English's "2 cloze stories". */
  extra?: string;
  tile: string;
  mark: string;
  href?: string;
}) {
  return (
    <article className={`card p-4 sm:p-5 flex gap-4 ${href ? "" : "opacity-80"}`}>
      <span
        className={`w-12 h-12 shrink-0 rounded-xl grid place-items-center font-display text-base font-semibold ${tile}`}
        aria-hidden="true"
      >
        {mark}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="font-semibold text-ink">{name}</h4>
          {board && (
            <span className="rounded-full bg-brand-tint px-2 py-0.5 text-xs font-medium text-brand">
              {board}
            </span>
          )}
          {href ? (
            <>
              {detail && (
                <span className="rounded-full bg-good-tint px-2 py-0.5 text-xs font-medium text-good tabular">
                  {detail}
                </span>
              )}
              {extra && (
                <span className="rounded-full bg-brand-tint px-2 py-0.5 text-xs font-medium text-brand tabular">
                  {extra}
                </span>
              )}
            </>
          ) : (
            <span className="rounded-full bg-warm-tint px-2 py-0.5 text-xs font-medium text-warm">
              Coming soon
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-ink-soft">{blurb}</p>
        {href ? (
          <Link href={href} className="mt-3 inline-block btn-primary px-3.5 py-1.5 text-sm">
            Start practising
          </Link>
        ) : (
          <button
            type="button"
            disabled
            className="mt-3 btn-quiet px-3.5 py-1.5 text-sm"
            title="Available when this subject opens"
          >
            Start practising
          </button>
        )}
      </div>
    </article>
  );
}

/** A titled panel for the right-hand column. */
export function SidePanel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card p-4">
      <h3 className="font-semibold text-ink">{title}</h3>
      {children}
    </div>
  );
}

const TIPS = [
  "Little and often beats a long cram - try 20 minutes a day.",
  "After each practice set, revisit the questions you got wrong.",
  "Mix topics in one session; it helps you remember for longer.",
];

export function StudyTips() {
  return (
    <SidePanel title="Study tips">
      <ul className="mt-2 space-y-2.5">
        {TIPS.map((tip) => (
          <li key={tip} className="flex gap-2 text-sm text-ink-soft">
            <span className="mt-1.5 w-1.5 h-1.5 shrink-0 rounded-full bg-login-gold" aria-hidden="true" />
            {tip}
          </li>
        ))}
      </ul>
    </SidePanel>
  );
}
