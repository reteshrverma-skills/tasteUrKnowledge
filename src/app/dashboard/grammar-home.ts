import { cache } from "react";
import { studentCallName, studentFullName, studentHandle } from "@/lib/nickname-rules";
import { prisma } from "@/lib/prisma";
import { isReviewer, type Session } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { SUBJECT_ORDER, compApproval } from "@/lib/english";
import { MATHS_SUBJECT_NAME } from "@/lib/maths";
import { NVR_SUBJECT_NAME, nvrApproval } from "@/lib/nvr";
import { isVrSubject, vrApproval } from "@/lib/vr";
import { pupilSchoolFor } from "@/lib/school-logo";
import { openFocusTopics, type FocusTopic } from "@/lib/focus";
import { answerCounts } from "@/lib/answer-counts";

export interface ProfileCardData {
  name: string;
  subtitle: string;
  userId: string;
  /**
   * highlight: shown in red, for a figure that needs the student's attention.
   * detail: a smaller line under the value.
   */
  stats: { label: string; value: string; detail?: string; highlight?: boolean }[];
}

/** Open focus topics, read once per request however many callers ask. */
const focusFor = cache(openFocusTopics);

/**
 * The Grammar School home's subjects with their counts, and the parent's
 * focus topics. The profile banner is loadGrammarCard, rendered once by the
 * dashboard layout. cache() so one request reads it once.
 */
export const loadGrammarHome = cache(async (session: Session | null) => {
  // Counts only this programme's content.
  const programme = programmeOf(session);
  // A Reviewer's counts include content still waiting for approval.
  const reviewer = await isReviewer(session);

  // Independent reads, so they go to the database together rather than
  // one after another.
  const [subjectRows, compCounts, mathsCount, nvrCount, vrCount, clozeCount, focusTopics] = await Promise.all([
    // Subjects come from the Subject table, but the four canonical ones are
    // always shown so a student never lands on an empty page.
    prisma.subject.findMany({
      select: { name: true },
      distinct: ["name"],
      orderBy: { order: "asc" },
    }),
    // Comprehensions are no longer filed by year - difficulty level alone
    // decides what a student may open - so every comprehension counts here.
    prisma.gsEnglishComp.groupBy({
      by: ["subjectName"],
      // Counts only what a student can open.
      where: { ...compApproval(reviewer), programmeCode: programme },
      _count: { _all: true },
    }),
    // Maths, Non-Verbal and Verbal each live in their own table, counted as
    // questions rather than comprehensions. A subject missing from here
    // reads as "Coming soon" however much content it actually has.
    prisma.gsMathsQuestion.count({ where: { programmeCode: programme } }),
    // Non-Verbal counts only published questions - all students can open.
    prisma.gsNvrQuestion.count({ where: { programmeCode: programme, ...nvrApproval(reviewer) } }),
    // Verbal likewise counts only published questions.
    prisma.gsVrQuestion.count({ where: { programmeCode: programme, ...vrApproval(reviewer) } }),
    // Published Story Cloze stories, shown on the English card beside its comprehensions.
    prisma.gsStoryCloze.count({ where: { programmeCode: programme, ...(reviewer ? {} : { status: "P" }) } }),
    // What a parent has asked this child to work on.
    session?.userType === "STUDENT"
      ? focusFor(session.userId)
      : Promise.resolve([] as FocusTopic[]),
  ]);

  const subjectNames = Array.from(
    new Set([...SUBJECT_ORDER, ...subjectRows.map((s) => s.name)])
  );

  const subjects = subjectNames.map((name) => {
    const lower = name.toLowerCase();
    // Maths, Verbal and Non-Verbal are banks of individual questions;
    // English is a shelf of comprehensions.
    const countsQuestions =
      lower === MATHS_SUBJECT_NAME.toLowerCase() ||
      lower === NVR_SUBJECT_NAME.toLowerCase() ||
      isVrSubject(name);
    const count =
      lower === MATHS_SUBJECT_NAME.toLowerCase()
        ? mathsCount
        : lower === NVR_SUBJECT_NAME.toLowerCase()
        ? nvrCount
        : isVrSubject(name)
        ? vrCount
        : compCounts.find((row) => row.subjectName?.toLowerCase() === lower)?._count._all ?? 0;
    const cloze = lower === "english" ? clozeCount : 0;
    return { name, count, countsQuestions, cloze };
  });

  return { subjects, focusTopics };
});

/**
 * The Grammar School profile banner: name, school, and per subject the
 * questions attempted and accuracy, plus open focus topics. Rendered by the
 * dashboard layout, which does not re-render when moving between menus, so
 * this is read on entering the dashboard rather than on every click.
 */
export const loadGrammarCard = cache(async (session: Session | null): Promise<ProfileCardData> => {
  const student = session?.userType === "STUDENT";
  const [profile, pupilSchool, focusTopics, answered] = await Promise.all([
    session
      ? prisma.userProfile.findUnique({
          where: { id: session.userId },
          select: { fName: true, mName: true, lName: true, nickName: true, profileName: true },
        })
      : null,
    pupilSchoolFor(session),
    student ? focusFor(session!.userId) : Promise.resolve([] as FocusTopic[]),
    student ? answerCounts(session!.userId) : Promise.resolve(null),
  ]);

  // Nickname when the parent set one, otherwise the first name.
  const studentName = profile ? studentCallName(profile) : "Student";

  // Students' card: full name, with the nickname as the @handle.
  const studentCard = student && profile;

  return {
    name: studentCard ? studentFullName(profile) : pupilSchool?.person ?? studentName,
    subtitle: pupilSchool ? pupilSchool.schoolName : "Grammar School 11+ student",
    userId: studentCard
      ? studentHandle(profile) || session?.profileName || ""
      : profile?.profileName ?? session?.profileName ?? "",
    stats: [
      // Per subject: questions answered and the share answered right.
      ...SUBJECT_ORDER.map((name) => {
        const { total, correct } = answered?.[name] ?? { total: 0, correct: 0 };
        return total > 0
          ? {
              label: name,
              value: `${Math.round((correct / total) * 100)}%`,
              detail: `${total.toLocaleString()} attempted`,
            }
          : { label: name, value: "—", detail: "Not started" };
      }),
      { label: "Focus topics", value: String(focusTopics.length), highlight: focusTopics.length > 0 },
    ],
  };
});
