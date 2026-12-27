import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/english";
import { PARENT_CONTACT_SELECT, parentContact, type ParentContact } from "@/lib/parent-contact";
import { TIME_SUBJECTS, timeSpent, type TimeSpent } from "@/lib/time-spent";
import { openFocusTopics, type FocusTopic } from "@/lib/focus";

/**
 * The progress email an admin sends a parent (/admin/parent-email): the
 * child's practice time per subject for today, this week and this month,
 * and the focus topics still open, with an optional note from the admin.
 */

export const MAX_NOTE_LENGTH = 2000;

export interface ProgressReport {
  studentId: number;
  child: string;
  parent: ParentContact | null;
  time: TimeSpent;
  focus: FocusTopic[];
}

/** Parents with at least one child, for the first dropdown. */
export async function parentsWithChildren() {
  const rows = await prisma.userProfile.findMany({
    where: { userType: "PARENT", isActive: true, children: { some: {} } },
    orderBy: [{ fName: "asc" }, { lName: "asc" }, { profileName: "asc" }],
    select: { id: true, fName: true, lName: true, profileName: true },
  });
  return rows.map((p) => ({ id: Number(p.id), name: displayName(p), login: p.profileName }));
}

/** One parent's children, for the second dropdown. */
export async function childrenOf(parentId: number) {
  const rows = await prisma.userStudentDetails.findMany({
    where: { parentId: BigInt(parentId), student: { NOT: { profileName: { startsWith: "deleted-" } } } },
    select: { student: { select: { id: true, fName: true, lName: true, profileName: true } } },
  });
  return rows
    .map((r) => ({ id: Number(r.student.id), name: displayName(r.student), login: r.student.profileName }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** A student's report, or null when there is no such student. */
export async function progressReport(studentId: number): Promise<ProgressReport | null> {
  const student = await prisma.userProfile.findFirst({
    where: { id: BigInt(studentId), userType: "STUDENT" },
    select: { fName: true, lName: true, profileName: true, ...PARENT_CONTACT_SELECT },
  });
  if (!student) return null;
  const [time, focus] = await Promise.all([timeSpent(studentId), openFocusTopics(studentId)]);
  return { studentId, child: displayName(student), parent: parentContact(student), time, focus };
}

/** "0m", "45m", "1h 05m", as on the dashboard. */
export function duration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

/** The email covers the week and the month; "today" is too short to be useful in a report. */
const PERIODS = [
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
] as const;

/** Bar colours, close to the dashboard's subject colours. */
const SUBJECT_COLOUR: Record<(typeof TIME_SUBJECTS)[number], string> = {
  English: "#a8650f",
  Maths: "#1f6fd1",
  Verbal: "#2e7d5b",
  "Non-Verbal": "#c2410c",
};

/**
 * Stands in for the admin's note in the preview, which fills it in as they
 * type. Only letters and underscores, so escaping leaves it alone.
 */
export const NOTE_PLACEHOLDER = "__ADMIN_NOTE__";

/** Focus topics by subject, in the dashboard's subject order. */
function focusBySubject(focus: FocusTopic[]) {
  const order = ["English", "Maths", "Verbal Reasoning", "Non-Verbal Reasoning"];
  const subjects = [...new Set(focus.map((f) => f.subject as string))].sort(
    (a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99)
  );
  return subjects.map((s) => ({ subject: s, topics: focus.filter((f) => f.subject === s) }));
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function progressEmailSubject(child: string): string {
  return `${child}'s practice update from SIGQS`;
}

/** greeting: "Dear Neeta," (ParentContact.greeting). */
/** How a parent sets focus topics, step by step, as the parent screens name things. */
function focusSteps(child: string, siteUrl: string) {
  return [
    `Sign in to SIGQS (${siteUrl}) with your parent login and go to Home.`,
    `Under ${child}, press Details next to the subject you want to work on.`,
    `In the "Focus next" section, press "Practise this" on a topic.`,
    `It then shows on ${child}'s dashboard under "Your focus topics", with a Start button.`,
  ];
}

/** The live site, linked in the "how to set focus topics" steps whichever server sends the email. */
const SITE_URL = "https://sigqs.uk";

export function progressEmailBody(greeting: string, report: ProgressReport, note: string): { text: string; html: string } {
  const siteUrl = SITE_URL;
  const steps = focusSteps(report.child, siteUrl);
  const stepsIntro = report.focus.length ? "To add or change focus topics:" : "None set yet. To choose focus topics:";
  const total = (p: (typeof PERIODS)[number]["key"]) => TIME_SUBJECTS.reduce((n, s) => n + report.time[p][s], 0);
  const groups = focusBySubject(report.focus);

  const text = [
    greeting,
    "",
    `Here is an update on ${report.child}'s practice on SIGQS.`,
    ...(note ? ["", note] : []),
    "",
    "TIME SPENT PRACTISING",
    ...TIME_SUBJECTS.map((s) => `${s}: this week ${duration(report.time.week[s])}, this month ${duration(report.time.month[s])}`),
    `Total: this week ${duration(total("week"))}, this month ${duration(total("month"))}`,
    "",
    "FOCUS TOPICS",
    ...(groups.length
      ? groups.flatMap((g) => [`${g.subject}:`, ...g.topics.map((t) => `  - ${t.label}${t.level ? ` (${t.level})` : ""}`)])
      : []),
    "",
    stepsIntro,
    ...steps.map((step, i) => `  ${i + 1}. ${step}`),
    "",
    "Kind regards,",
    "SIGQS Support",
  ].join("\n");

  // Bars are tables, not images or SVG, so every mail app shows them.
  // All bars are scaled against the busiest subject's month.
  const most = Math.max(...TIME_SUBJECTS.map((s) => report.time.month[s]), 1);
  const bar = (seconds: number, colour: string, faded: boolean) => {
    const pct = seconds > 0 ? Math.max(2, Math.round((seconds / most) * 100)) : 0;
    const fill = pct
      ? `<table role="presentation" width="${pct}%" cellpadding="0" cellspacing="0" border="0"><tr><td height="10" bgcolor="${colour}" style="height:10px;background:${colour};${faded ? "opacity:0.55;" : ""}border-radius:5px;font-size:0;line-height:0">&nbsp;</td></tr></table>`
      : "";
    return `<td bgcolor="#e8edf0" style="background:#e8edf0;border-radius:5px;padding:0">${fill}</td>`;
  };
  const chart = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;margin:8px 0 4px">
${TIME_SUBJECTS.map((s) => {
  const colour = SUBJECT_COLOUR[s];
  const line = (p: (typeof PERIODS)[number], faded: boolean) =>
    `<tr><td style="width:84px;padding:3px 8px 3px 0;font-size:12px;color:#5b6670;white-space:nowrap">${p.label}</td>${bar(report.time[p.key][s], colour, faded)}<td style="width:64px;padding:3px 0 3px 8px;font-size:13px;text-align:right;white-space:nowrap;font-weight:600;color:#1b2329">${duration(report.time[p.key][s])}</td></tr>`;
  return `<tr><td colspan="3" style="padding:10px 0 2px;font-weight:600;color:#1b2329">${s}</td></tr>
${line(PERIODS[0], true)}
${line(PERIODS[1], false)}`;
}).join("\n")}
<tr><td colspan="3" style="padding:12px 0 0;border-top:1px solid #e3e8ec;font-size:14px;color:#1b2329">
<strong>Total</strong> &nbsp; this week <strong>${duration(total("week"))}</strong> &nbsp;·&nbsp; this month <strong>${duration(total("month"))}</strong>
</td></tr>
</table>`;

  const focusHtml = groups.length
    ? groups
        .map(
          (g) =>
            `<p style="margin:8px 0 4px;font-weight:600">${escapeHtml(g.subject)}</p><ul style="margin:0 0 8px;padding-left:20px">${g.topics
              .map((t) => `<li>${escapeHtml(t.label)}${t.level ? ` <span style="color:#5b6670">(${escapeHtml(t.level)})</span>` : ""}</li>`)
              .join("")}</ul>`
        )
        .join("")
    : "";
  const link = `<a href="${escapeHtml(siteUrl)}/parent" style="color:#0e5f74">${escapeHtml(siteUrl.replace(/^https?:\/\//, ""))}</a>`;
  const stepsHtml = `<div style="margin:12px 0 0;padding:12px 16px;background:#eef6f8;border-radius:8px">
<p style="margin:0 0 6px;font-weight:600">${escapeHtml(stepsIntro)}</p>
<ol style="margin:0;padding-left:20px">${steps
    .map((step, i) => `<li style="margin:2px 0">${i === 0 ? `Sign in to SIGQS (${link}) with your parent login and go to <strong>Home</strong>.` : escapeHtml(step)}</li>`)
    .join("")}</ol>
</div>`;

  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1b2329;max-width:600px">
<p>${escapeHtml(greeting)}</p>
<p>Here is an update on ${escapeHtml(report.child)}'s practice on SIGQS.</p>
${note ? `<p>${escapeHtml(note).replace(/\r?\n/g, "<br>\n")}</p>` : ""}
<h3 style="margin:20px 0 4px;font-size:16px">Time spent practising</h3>
${chart}
<h3 style="margin:20px 0 4px;font-size:16px">Focus topics</h3>
${focusHtml}
${stepsHtml}
<p style="margin-top:20px">Kind regards,<br>SIGQS Support</p>
</div>`;

  return { text, html };
}
