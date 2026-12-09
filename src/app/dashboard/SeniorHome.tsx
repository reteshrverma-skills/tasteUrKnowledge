import Link from "next/link";
import { studentCallName, studentFullName, studentHandle } from "@/lib/nickname-rules";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import type { ProfileCardData } from "./grammar-home";
import type { Session } from "@/lib/auth";
import { studentChoices, subjectsFor } from "@/lib/senior-subjects";
import {
  SidePanel,
  StudentHomeShell,
  StudyTips,
  WelcomeCard,
} from "./StudentHome";

/**
 * Home for GCSE and A-Level students.
 *
 * No GCSE / A-Level content is loaded yet, so the subjects are a fixed list
 * shown as "coming soon", and progress shows an empty state. Swap the lists
 * for real queries (scoped with inProgramme) once content exists.
 */

type Subject = { name: string; blurb: string; tile: string; mark: string };

const SUBJECTS: Record<string, Subject[]> = {
  GCSE: [
    { name: "Mathematics", blurb: "Number, algebra, geometry and statistics, Foundation and Higher.", tile: "bg-explorer-tint text-explorer", mark: "∑" },
    { name: "English Language", blurb: "Reading for meaning, language analysis and writing tasks.", tile: "bg-master-tint text-master", mark: "Aa" },
    { name: "English Literature", blurb: "Set texts, poetry and unseen extracts.", tile: "bg-starter-tint text-starter", mark: "“”" },
    { name: "Biology", blurb: "Cells, organisms, genetics and ecology.", tile: "bg-good-tint text-good", mark: "Bi" },
    { name: "Chemistry", blurb: "Atomic structure, bonding, reactions and rates.", tile: "bg-challenger-tint text-challenger", mark: "⚗" },
    { name: "Physics", blurb: "Forces, energy, waves, electricity and space.", tile: "bg-warm-tint text-warm", mark: "⚛" },
  ],
  ALEVEL: [
    { name: "Mathematics", blurb: "Pure maths, statistics and mechanics.", tile: "bg-explorer-tint text-explorer", mark: "∫" },
    { name: "Further Mathematics", blurb: "Complex numbers, matrices and further calculus.", tile: "bg-navigator-tint text-navigator", mark: "∞" },
    { name: "Biology", blurb: "Biochemistry, genetics, physiology and ecosystems.", tile: "bg-good-tint text-good", mark: "Bi" },
    { name: "Chemistry", blurb: "Physical, inorganic and organic chemistry.", tile: "bg-challenger-tint text-challenger", mark: "⚗" },
    { name: "Physics", blurb: "Mechanics, fields, quantum and particle physics.", tile: "bg-warm-tint text-warm", mark: "⚛" },
    { name: "Economics", blurb: "Micro and macro economics with data response.", tile: "bg-master-tint text-master", mark: "£" },
  ],
};

/** The GCSE / A-Level profile card and greeting. cache() so one request reads it once. */
export const loadSeniorHome = cache(async (session: Session) => {
  const [profile, choices] = await Promise.all([prisma.userProfile.findUnique({
    where: { id: session.userId },
    select: {
      fName: true,
      mName: true,
      lName: true,
      nickName: true,
      profileName: true,
      programme: { select: { code: true, name: true } },
    },
  }), studentChoices(session.userId, session.programme)]);

  // Subject name -> "AQA · 7357" for the subjects chosen on My Profile.
  const boardByName = new Map<string, string>();
  for (const subject of subjectsFor(session.programme)) {
    const choice = choices.find((c) => c.subjectCode === subject.code);
    const board = subject.boards.find((b) => b.code === choice?.boardCode);
    if (board) boardByName.set(subject.name, `${board.name} · ${board.specCode}`);
  }

  // Nickname when the parent set one, otherwise the first name.
  const name = profile ? studentCallName(profile) : "Student";
  const programmeName = profile?.programme.name ?? session.programme;
  // Only the subjects the student chose on My Profile.
  const subjects = (SUBJECTS[profile?.programme.code ?? session.programme] ?? SUBJECTS.GCSE).filter(
    (s) => boardByName.has(s.name)
  );
  // Students' card: full name, with the nickname as the @handle.
  const studentCard = session.userType === "STUDENT" && profile;
  const card: ProfileCardData = {
    name: studentCard ? studentFullName(profile) : name,
    subtitle: `${programmeName} student`,
    userId: studentCard
      ? studentHandle(profile) || session.profileName
      : profile?.profileName ?? session.profileName,
    stats: [
      { label: "Practice sessions", value: "0" },
      { label: "Questions answered", value: "0" },
      { label: "Subjects chosen", value: String(boardByName.size) },
    ],
  };
  return { card, firstName: name, programmeName, subjects, boardByName };
});

export async function SeniorHome({ session }: { session: Session }) {
  const { card, firstName, programmeName } = await loadSeniorHome(session);

  return (
    <StudentHomeShell
      {...card}
      feed={
        <>
          <WelcomeCard eyebrow={`${programmeName.toUpperCase()} PREPARATION`} title={`Welcome, ${firstName}!`}>
            Your {programmeName} practice space is being prepared. Your subjects are under{" "}
            <Link href="/dashboard/subjects" className="font-medium text-brand hover:underline">
              Subjects
            </Link>{" "}
            and your test results under{" "}
            <Link href="/dashboard/progress" className="font-medium text-brand hover:underline">
              Progress
            </Link>
            .
          </WelcomeCard>
        </>
      }
      side={
        <>
          <SidePanel title="Your progress">
            <div className="mt-3 rounded-lg bg-ground px-3 py-6 text-center">
              <svg
                viewBox="0 0 24 24"
                className="mx-auto w-8 h-8 fill-none stroke-ink-faint [stroke-width:1.8] [stroke-linecap:round]"
                aria-hidden="true"
              >
                <path d="M4 20v-5M10 20v-9M16 20v-6M22 20V8" />
              </svg>
              <p className="mt-2 text-sm text-ink-soft">
                Scores and streaks will show here once you start practising.
              </p>
            </div>
          </SidePanel>
          <StudyTips />
        </>
      }
    />
  );
}
