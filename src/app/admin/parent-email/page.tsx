import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { WelcomeCard } from "@/app/dashboard/StudentHome";
import {
  MAX_NOTE_LENGTH,
  NOTE_PLACEHOLDER,
  childrenOf,
  parentsWithChildren,
  progressEmailBody,
  progressEmailSubject,
  progressReport,
} from "@/lib/progress-email";
import { SendProgress } from "./SendProgress";

const idOf = (value: string | undefined) => (value && /^\d{1,15}$/.test(value) ? Number(value) : null);

/**
 * Admin: email a parent their child's progress - practice time per subject
 * and the open focus topics. Choose the parent, then the child, check the
 * preview and send.
 */
export default async function ParentEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ parent?: string; student?: string }>;
}) {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");

  const params = await searchParams;
  const parents = await parentsWithChildren();
  const parentId = parents.some((p) => p.id === idOf(params.parent)) ? idOf(params.parent) : null;
  const children = parentId ? await childrenOf(parentId) : [];
  // One child is chosen for you.
  const studentId =
    children.find((c) => c.id === idOf(params.student))?.id ?? (children.length === 1 ? children[0].id : null);
  const report = studentId ? await progressReport(studentId) : null;

  return (
    <>
      <Link href="/admin" className="inline-block text-sm font-medium text-ink-soft hover:text-brand transition">
        ← Back to dashboard
      </Link>
      <WelcomeCard eyebrow="PARENTS" title="Email progress to a parent">
        Choose the parent, then the child. Check the email preview, add a note if you like, and send.
      </WelcomeCard>

      <div className="card p-5">
        {/* A plain GET form: choosing a parent reloads the list of children. */}
        <form action="/admin/parent-email" method="get" className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            <span className="label">Parent</span>
            <select name="parent" defaultValue={parentId ?? ""} className="field mt-1.5 min-w-64">
              <option value="">Choose a parent</option>
              {parents.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.login})
                </option>
              ))}
            </select>
          </label>
          {parentId && (
            <label className="text-sm">
              <span className="label">Student</span>
              <select name="student" defaultValue={studentId ?? ""} className="field mt-1.5 min-w-56">
                <option value="">Choose a child</option>
                {children.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.login})
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="submit" className="btn-quiet px-4 py-2 text-sm">
            {parentId ? "Show" : "Next"}
          </button>
        </form>
        {parentId && children.length === 0 && <p className="mt-3 text-sm text-ink-soft">This parent has no children linked.</p>}
      </div>

      {report && (
        <div className="card p-5 space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">{report.child}</h2>
            <p className="text-sm text-ink-soft">
              {report.parent ? `Parent: ${report.parent.name} · ${report.parent.email}` : "No parent email on file"}
            </p>
          </div>
          {report.parent ? (
            <SendProgress
              key={report.studentId}
              studentId={report.studentId}
              to={report.parent.email}
              mailSubject={progressEmailSubject(report.child)}
              previewHtml={progressEmailBody(report.parent.greeting, report, NOTE_PLACEHOLDER).html}
              noteMark={NOTE_PLACEHOLDER}
              maxLength={MAX_NOTE_LENGTH}
            />
          ) : (
            <p className="text-sm text-poor">This student has no active parent with an email, so nothing can be sent.</p>
          )}
        </div>
      )}
    </>
  );
}
