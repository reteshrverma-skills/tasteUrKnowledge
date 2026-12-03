import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/english";
import { listYears, requireSchoolStaff } from "@/lib/school";
import type { ProfileCardData } from "@/app/dashboard/grammar-home";

/** The signed-in School Admin, or null. Read once per request. */
export const schoolAdmin = cache(() => requireSchoolStaff(["SCHOOL_ADMIN"]).catch(() => null));

/** Every Year with this school's teachers and pupil count. Read once per request. */
export const schoolYears = cache(async () => {
  const staff = await schoolAdmin();
  return staff ? listYears(staff) : [];
});

/**
 * The School Admin's profile banner, the same on every /school page: their
 * name and school, and across the tiles its teachers, pupils and Years.
 * Rendered by the layout; saving a form refreshes it.
 */
export async function loadSchoolCard(): Promise<ProfileCardData | null> {
  const staff = await schoolAdmin();
  if (!staff) return null;

  const [me, school, teacherCount, years] = await Promise.all([
    prisma.userProfile.findUnique({
      where: { id: staff.userId },
      select: { fName: true, mName: true, lName: true, profileName: true },
    }),
    prisma.school.findUnique({
      where: { id: staff.schoolId },
      select: { name: true, maxStudents: true },
    }),
    prisma.userProfile.count({
      where: { schoolId: staff.schoolId, userType: "TEACHER", isActive: true },
    }),
    schoolYears(),
  ]);

  return {
    name: me ? displayName(me) : "School Admin",
    subtitle: school ? `School Admin · ${school.name}` : "School Admin",
    userId: me?.profileName ?? staff.session.profileName,
    stats: [
      { label: "Active teachers", value: String(teacherCount) },
      {
        label: "Active pupils",
        value: String(years.reduce((sum, y) => sum + y.studentCount, 0)),
        detail: school?.maxStudents != null ? `of ${school.maxStudents} seats` : undefined,
      },
      { label: "Years with pupils", value: String(years.filter((y) => y.studentCount > 0).length) },
    ],
  };
}
