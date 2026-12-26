import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { openReportCounts } from "@/lib/reported-questions";
import { readyCounts } from "@/lib/publish";
import { ADMIN_MENU } from "@/components/ProfileMenu";
import { SidePanel, WelcomeCard } from "@/app/dashboard/StudentHome";
import { RefreshQuestionBank } from "./RefreshQuestionBank";

const REPORTED_HREF = "/admin/reported-questions";
const PUBLISH_HREF = "/admin/publish";

/**
 * Where an admin lands after logging in, laid out like the parent dashboard:
 * the profile banner (from the layout) across the top, shortcuts to the
 * account tools on the left and the content tools on the right.
 */
const TOOLS = [
  {
    href: PUBLISH_HREF,
    title: "Publish",
    blurb:
      "Approved Non-Verbal, Verbal, Comprehension and Story Cloze content: publish it to students, or return it with a reason",
    letter: "P",
    tone: "bg-good",
  },
  {
    href: "/admin/english",
    title: "English Comprehension",
    blurb: "Add year-wise comprehension stories with their questions in one go",
    letter: "E",
    tone: "bg-master",
  },
  {
    href: "/admin/english/generate",
    title: "Generate English with Claude",
    blurb:
      "Draft a new comprehension from your prompt, a level and reference passages; review it before saving",
    letter: "G",
    tone: "bg-explorer",
  },
  {
    href: "/admin/story-cloze",
    title: "Story Cloze",
    blurb: "Stories with blanks and a word bank: write one or draft it with Claude, approve it, then publish it",
    letter: "S",
    tone: "bg-starter",
  },
  {
    href: "/admin/question-mix",
    title: "Question mix",
    blurb: "How many Easy, Medium and Hard questions each Practice, Mixed practice and Word Duel round draws",
    letter: "Q",
    tone: "bg-navigator",
  },
  {
    href: "/admin/mock-tests",
    title: "Mock tests",
    blurb:
      "Grammar School mock papers: set the dates, break and section times, review the questions and approve",
    letter: "M",
    tone: "bg-challenger",
  },
  {
    href: "/admin/nvr",
    title: "Non-Verbal Reasoning",
    blurb: "Browse questions by stage and topic, with their database IDs",
    letter: "N",
    tone: "bg-navigator",
  },
  {
    href: REPORTED_HREF,
    title: "Reported questions",
    blurb: "Review the questions students reported as unclear",
    letter: "R",
    tone: "bg-poor",
  },
];

/** Account tools go in the side panel; the tiles above already cover content. */
const SHORTCUTS = ADMIN_MENU.filter(
  (item) => item.href !== "/admin" && !TOOLS.some((tool) => tool.href === item.href)
);

export default async function AdminPage() {
  // The proxy guards /admin; the page checks the role as well.
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");

  const [reported, ready] = await Promise.all([
    openReportCounts(programmeOf(session)),
    readyCounts(programmeOf(session)),
  ]);
  const toReview = reported.maths + reported.vr + reported.nvr;
  const toPublish = ready.nvr + ready.vr + ready.comp + ready.story;

  return (
    // Under the layout's profile banner: account shortcuts left, content tools right.
    <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)] items-start">
        {/* Left: account tools. */}
        <aside className="space-y-4 lg:sticky lg:top-20">
          <RefreshQuestionBank />
          <SidePanel title="Quick links">
            <ul className="mt-2 divide-y divide-line">
              {SHORTCUTS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="block py-2.5 text-sm hover:text-brand transition">
                    <span className="block font-semibold text-ink">{item.label}</span>
                    <span className="block text-xs text-ink-faint">{item.hint}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </SidePanel>
        </aside>

        {/* Right: content tools. */}
        <section className="space-y-4 min-w-0">
          <WelcomeCard eyebrow="ADMIN DASHBOARD" title={`Welcome, ${session.profileName}!`}>
            Manage quiz content and platform settings.
          </WelcomeCard>

          <h3 className="pt-1 text-sm font-semibold text-ink-soft">Content</h3>

          {TOOLS.map((tool) => (
            <Link
              key={tool.href}
              href={tool.href}
              className="card group flex items-center gap-4 px-5 sm:px-6 py-5 transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              <span
                className={`w-11 h-11 rounded-full ${tool.tone} text-white grid place-items-center font-display font-semibold shrink-0`}
                aria-hidden="true"
              >
                {tool.letter}
              </span>
              <span className="min-w-0">
                <span className="block font-display font-semibold text-ink group-hover:text-brand transition">
                  {tool.title}
                  {tool.href === REPORTED_HREF && toReview > 0 && (
                    <span className="chip ml-2 bg-poor-tint text-poor">{toReview} to review</span>
                  )}
                  {tool.href === PUBLISH_HREF && toPublish > 0 && (
                    <span className="chip ml-2 bg-good-tint text-good">{toPublish.toLocaleString()} ready</span>
                  )}
                </span>
                <span className="block text-sm text-ink-soft mt-0.5">{tool.blurb}</span>
              </span>
              <span
                aria-hidden="true"
                className="ml-auto text-brand font-semibold transition-transform group-hover:translate-x-0.5"
              >
                →
              </span>
            </Link>
          ))}

        </section>

    </div>
  );
}
