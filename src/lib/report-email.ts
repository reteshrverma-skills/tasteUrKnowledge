import { normaliseOption } from "@/lib/tracker";
import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/english";
import { PARENT_CONTACT_SELECT, parentContact } from "@/lib/parent-contact";
import { REPORT_SUBJECTS, questionContent, type QuestionContent, type ReportSubject } from "@/lib/reported-questions";

/** The email an admin sends a parent about a question their child reported. */

export const MAX_RESPONSE_LENGTH = 4000;
const SECTION = "Reported Questions";

export function reportEmailSubject(subject: ReportSubject, questionId: number): string {
  const label = REPORT_SUBJECTS.find((s) => s.key === subject)?.label;
  return `Your child's question review: ${label} question ${questionId}`;
}

/** The question as it is written out under the admin's response. */
export function reportEmailQuestion(subject: ReportSubject, q: QuestionContent, chosen: string | null): string {
  const label = REPORT_SUBJECTS.find((s) => s.key === subject)?.label;
  const lines = [
    `Question ID: ${q.id}`,
    `Subject: ${[label, q.topic, q.subTopic].filter(Boolean).join(" - ")}`,
    "",
    q.quest?.trim() || "",
  ];
  // Non-Verbal options are drawings, which a text email cannot show.
  if (subject !== "nvr") {
    lines.push("");
    for (const letter of ["A", "B", "C", "D", "E"] as const) {
      const text = q.options[`option${letter}`]?.trim();
      if (text) lines.push(`${letter}: ${text}`);
    }
  }
  if (subject === "nvr" || q.figure) {
    lines.push("", "To see the pictures for this question, open Review in your child's account.");
  }
  lines.push("", `Your child's answer: ${chosen ?? "not answered"}`);
  if (q.answer) lines.push(`Correct answer: ${q.answer}`);
  if (q.explanation?.trim()) lines.push("", `Explanation: ${q.explanation.trim()}`);
  return lines.join("\n");
}

/** The fixed wording around the admin's response, which goes between the two. */
export function reportEmailParts(parent: string, child: string, question: string) {
  return {
    before: [
      `Hello ${parent},`,
      "",
      `${child} asked us to review a question on SIGQS. Here is our response:`,
      "",
      "Thank you for your patience and understanding.",
      "",
      "We have reviewed the reported questions. Please find the details below.",
    ].join("\n"),
    after: [
      "----------------------------------------",
      `Student: ${child}`,
      question,
      "----------------------------------------",
      "",
      `For a more detailed review, kindly log in using your child's account and navigate to the ${SECTION} section (Review in the top menu), where you will find a detailed explanation for each reported question.`,
      "",
      "We truly appreciate your feedback, as it helps us continuously improve SIGQS and provide a better learning experience for children.",
      "",
      "SIGQS Support",
      "support@sigqs.uk",
    ].join("\n"),
  };
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The whole email, as plain text and as HTML with the section name in bold. */
export function reportEmailBody(parent: string, child: string, response: string, question: string) {
  const { before, after } = reportEmailParts(parent, child, question);
  const toHtml = (text: string) => escapeHtml(text).replace(/\r?\n/g, "<br>\n");
  const afterHtml = toHtml(after).replace(`the ${SECTION} section`, `the <strong>${SECTION}</strong> section`);
  return {
    text: [before, response, after].join("\n\n"),
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5">${[
      toHtml(before),
      toHtml(response),
      afterHtml,
    ].join("<br>\n<br>\n")}</div>`,
  };
}

/**
 * One report with its question, student and parent, or null when the row is
 * not a report in this programme. The recipient always comes from here, never
 * from the browser.
 */
export async function reportForEmail(subject: ReportSubject, programme: string, rowId: number) {
  const args = {
    where: { id: BigInt(rowId), flaggedUnclearAt: { not: null }, question: { programmeCode: programme } },
    select: { questionId: true, studentId: true, chosenOption: true },
  } as const;
  const row =
    subject === "maths"
      ? await prisma.testTrackerMath.findFirst(args)
      : subject === "vr"
      ? await prisma.testTrackerVr.findFirst(args)
      : await prisma.testTrackerNvr.findFirst(args);
  if (!row || row.questionId === null || row.studentId === null) return null;

  const [question, student] = await Promise.all([
    questionContent(subject, row.questionId),
    prisma.userProfile.findUnique({
      where: { id: row.studentId },
      select: { fName: true, lName: true, profileName: true, ...PARENT_CONTACT_SELECT },
    }),
  ]);
  if (!question || !student) return null;
  return {
    question,
    chosen: normaliseOption(row.chosenOption),
    child: displayName(student),
    parent: parentContact(student),
  };
}
