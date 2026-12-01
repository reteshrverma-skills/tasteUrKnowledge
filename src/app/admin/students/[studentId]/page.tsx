import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/english";
import { DeleteChild } from "@/app/parent/children/[studentId]/DeleteChild";

/**
 * Admin-only: one student's profile - who they are, who they belong to and
 * how much test history they have - with the delete panel: keep the test
 * history (profile anonymised) or erase everything.
 */
export default async function AdminStudentPage({ params }: { params: Promise<{ studentId: string }> }) {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");

  const { studentId: raw } = await params;
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();

  const student = await prisma.userProfile.findFirst({
    where: { id, userType: "STUDENT" },
    select: {
      profileName: true,
      fName: true,
      mName: true,
      lName: true,
      isActive: true,
      programmeCode: true,
      createDate: true,
      school: { select: { name: true } },
      studentDetails: {
        select: { parent: { select: { profileName: true, fName: true, mName: true, lName: true } } },
      },
    },
  });
  if (!student) notFound();

  const sid = BigInt(id);
  const [english, maths, vr, nvr, mocks, papers] = await Promise.all([
    prisma.testTrackerEnglishMain.count({ where: { studentId: sid } }),
    prisma.testTrackerMathMain.count({ where: { studentId: sid } }),
    prisma.testTrackerVrMain.count({ where: { studentId: sid } }),
    prisma.testTrackerNvrMain.count({ where: { studentId: sid } }),
    prisma.mockTestAttempt.count({ where: { studentId: sid } }),
    prisma.studentPaper.count({ where: { studentId: sid } }),
  ]);
  const parent = student.studentDetails?.parent;
  const anonymised = student.profileName.startsWith("deleted-");

  const details: [string, string][] = [
    ["Login id", `@${student.profileName}`],
    ["Programme", student.programmeCode],
    ["Parent", parent ? `${displayName(parent)} (@${parent.profileName})` : "—"],
    ["School", student.school?.name ?? "—"],
    ["Status", student.isActive ? "Active" : "Inactive"],
    ["Joined", student.createDate.toLocaleDateString("en-GB")],
  ];
  const history: [string, number][] = [
    ["English rounds", english],
    ["Maths rounds", maths],
    ["Verbal rounds", vr],
    ["Non-Verbal rounds", nvr],
    ["Mock test sittings", mocks],
    ["Uploaded papers", papers],
  ];

  return (
    <>
      <Link
        href="/admin/students"
        className="inline-block text-sm font-medium text-ink-soft hover:text-brand transition"
      >
        ← Students
      </Link>

      <article className="card p-5 sm:p-6 space-y-5">
        <div>
          <p className="eyebrow">STUDENT</p>
          <h2 className="font-display text-xl font-semibold text-ink">{displayName(student)}</h2>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
          {details.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-ink-faint">{k}</dt>
              <dd className="text-ink break-all">{v}</dd>
            </div>
          ))}
        </dl>
        <div>
          <p className="eyebrow mb-2">Test history</p>
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {history.map(([k, v]) => (
              <div key={k} className="rounded-lg bg-ground px-3 py-2.5">
                <dt className="text-xs text-ink-soft">{k}</dt>
                <dd className="font-display text-lg font-semibold text-brand tabular">{v.toLocaleString()}</dd>
              </div>
            ))}
          </dl>
        </div>
      </article>

      {anonymised && (
        <p className="card p-5 text-sm text-ink-soft">
          This profile was already deleted with its test data kept. Choose &ldquo;Delete completely&rdquo; below to
          erase the remaining history too.
        </p>
      )}

      <DeleteChild
        studentId={id}
        profileName={student.profileName}
        endpoint={`/api/admin/students/${id}`}
        doneHref={`/admin/students?deleted=${encodeURIComponent(student.profileName)}`}
      />
    </>
  );
}
