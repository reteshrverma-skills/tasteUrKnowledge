import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/english";
import { WelcomeCard } from "@/app/dashboard/StudentHome";
import { CreateTeacherForm, EditTeacherForm } from "@/components/SchoolForms";
import { SchoolFrame } from "../SchoolFrame";
import { schoolAdmin, schoolYears } from "../school-home";

const BASE_HREF = "/school/teachers";

/**
 * School Admin: the school's teachers. Picking one opens it on the right
 * (?edit=id); Save or Cancel goes back to the add form.
 */
export default async function SchoolTeachersPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const staff = await schoolAdmin();
  if (!staff) redirect("/login");

  const { edit } = await searchParams;
  const [teachers, years] = await Promise.all([
    prisma.userProfile.findMany({
      where: { schoolId: staff.schoolId, userType: "TEACHER" },
      orderBy: [{ fName: "asc" }, { lName: "asc" }],
      select: {
        id: true,
        fName: true,
        mName: true,
        lName: true,
        profileName: true,
        isActive: true,
        personalDetails: { select: { emailAddress: true } },
        classesTaught: {
          where: { removedAt: null },
          select: { classId: true, masterClass: { select: { name: true, order: true } } },
        },
      },
    }),
    schoolYears(),
  ]);

  const yearOptions = years.map((y) => ({ id: y.id, label: y.name }));
  const editing = teachers.find((t) => Number(t.id) === Number(edit));

  return (
    <SchoolFrame
      title="Teachers"
      items={teachers.map((t) => ({
        id: Number(t.id),
        name: displayName(t),
        line:
          t.classesTaught
            .map((c) => c.masterClass)
            .sort((a, b) => a.order - b.order)
            .map((y) => y.name)
            .join(", ") || "No year",
        href: `${BASE_HREF}?edit=${t.id}`,
        isActive: t.isActive,
      }))}
      selected={editing && Number(editing.id)}
      emptyText="No teachers yet."
      addHref={BASE_HREF}
      addLabel="+ Add a teacher"
    >
      {editing ? (
        <WelcomeCard eyebrow="TEACHERS" title={`Edit ${displayName(editing)}`}>
          Change their details, the years they teach or their password.
        </WelcomeCard>
      ) : (
        <WelcomeCard eyebrow="TEACHERS" title="Add a teacher">
          Each teacher gets their own login and sees the pupils of the years they teach.
        </WelcomeCard>
      )}

      <div className="card p-5 sm:p-6">
        {editing ? (
          <EditTeacherForm
            key={String(editing.id)}
            teacher={{
              id: Number(editing.id),
              fName: editing.fName ?? "",
              lName: editing.lName ?? "",
              email: editing.personalDetails?.emailAddress ?? "",
              profileName: editing.profileName,
              isActive: editing.isActive,
              yearIds: editing.classesTaught.map((c) => c.classId),
            }}
            years={yearOptions}
            doneHref={BASE_HREF}
          />
        ) : (
          <CreateTeacherForm years={yearOptions} />
        )}
      </div>
    </SchoolFrame>
  );
}
