import Link from "next/link";
import { redirect } from "next/navigation";
import { listPupils } from "@/lib/school";
import { WelcomeCard } from "@/app/dashboard/StudentHome";
import { AddPupilForm, EditPupilForm, ParentLinkForm, UnlinkFromSchoolForm } from "@/components/SchoolForms";
import { prisma } from "@/lib/prisma";
import { SchoolFrame } from "../SchoolFrame";
import { schoolAdmin, schoolYears } from "../school-home";

/** This page's address, keeping the chosen Year. */
function pupilsHref(yearId?: string, edit?: number) {
  const params = new URLSearchParams();
  if (yearId) params.set("year", yearId);
  if (edit) params.set("edit", String(edit));
  const query = params.toString();
  return query ? `/school/pupils?${query}` : "/school/pupils";
}

/**
 * School Admin: the school's pupils, all or one Year's (?year=). Picking one
 * opens it on the right (?edit=id); Save or Cancel goes back to the add form.
 * Pupils are opened for practice by their teacher, not from here.
 */
export default async function SchoolPupilsPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; edit?: string }>;
}) {
  const staff = await schoolAdmin();
  if (!staff) redirect("/login");

  const { year: requestedYear, edit } = await searchParams;
  const years = await schoolYears();
  const [pupils, school] = await Promise.all([
    listPupils(staff, years.map((y) => y.id), { includeInactive: true }),
    prisma.school.findUnique({ where: { id: staff.schoolId }, select: { name: true } }),
  ]);

  const yearId = years.find((y) => y.id === requestedYear)?.id;
  const shown = yearId ? pupils.filter((p) => p.yearId === yearId) : pupils;
  const editing = pupils.find((p) => p.studentId === Number(edit));

  const yearOptions = years.map((y) => ({ id: y.id, label: y.name }));
  const filterYears = years.filter((y) => y.id === yearId || pupils.some((p) => p.yearId === y.id));

  return (
    <SchoolFrame
      title="Pupils"
      items={shown.map((p) => ({
        id: p.studentId,
        name: p.name,
        line: [p.yearName, p.username, p.parent && `parent ${p.parent.name}`].filter(Boolean).join(" · "),
        href: pupilsHref(yearId, p.studentId),
        isActive: p.isActive,
        inSession: p.inSession,
      }))}
      selected={editing?.studentId}
      emptyText={yearId ? "No pupils in this year yet." : "No pupils yet."}
      addHref={pupilsHref(yearId)}
      addLabel="+ Add a pupil"
      filter={
        (filterYears.length > 1 || yearId) && (
          <nav aria-label="Year" className="flex flex-wrap gap-2">
            {[{ id: undefined, name: "All years" }, ...filterYears].map((y) => {
              const active = y.id === yearId;
              return (
                <Link
                  key={y.id ?? "all"}
                  href={pupilsHref(y.id)}
                  aria-current={active ? "page" : undefined}
                  className={`chip chip-lg border transition ${
                    active
                      ? "bg-brand text-white border-brand"
                      : "bg-surface text-ink border-line-strong hover:border-brand"
                  }`}
                >
                  {y.name}
                </Link>
              );
            })}
          </nav>
        )
      }
    >
      {editing ? (
        <WelcomeCard eyebrow="PUPILS" title={`Edit ${editing.name}`}>
          Change their details, link their parent&apos;s account, or unlink them from the school.
        </WelcomeCard>
      ) : (
        <WelcomeCard eyebrow="PUPILS" title="Add a pupil">
          Pupils practise in class when their teacher opens them.
        </WelcomeCard>
      )}

      <div className="card p-5 sm:p-6">
        {editing ? (
          <>
            <EditPupilForm
              key={editing.studentId}
              pupil={editing}
              years={yearOptions}
              doneHref={pupilsHref(yearId)}
            />
            <ParentLinkForm key={`parent-${editing.studentId}`} pupil={editing} />
            <UnlinkFromSchoolForm
              key={`school-${editing.studentId}`}
              pupil={editing}
              schoolName={school?.name ?? "the school"}
              doneHref={pupilsHref(yearId)}
            />
          </>
        ) : (
          <AddPupilForm years={yearOptions} />
        )}
      </div>
    </SchoolFrame>
  );
}
