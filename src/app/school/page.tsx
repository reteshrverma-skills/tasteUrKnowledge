import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { logoUrlFor } from "@/lib/school-logo";
import { SchoolLogoEditor } from "@/components/SchoolForms";
import { schoolAdmin, schoolYears } from "./school-home";

/**
 * Where a School Admin lands after logging in, laid out like the parent home:
 * the profile banner across the top (from the layout), then the school's logo
 * and its Years full width - who teaches each and how many pupils it has. Adding and editing are under Teachers and Pupils in the bar above.
 */
export default async function SchoolPage() {
  const staff = await schoolAdmin();
  if (!staff) redirect("/login");

  const [school, allYears] = await Promise.all([
    prisma.school.findUnique({
      where: { id: staff.schoolId },
      select: { logoUpdatedAt: true },
    }),
    schoolYears(),
  ]);
  // Years the school does not use would only be empty cards.
  const years = allYears.filter((y) => y.studentCount > 0 || y.teachers.length > 0);

  return (
    <div className="min-h-screen bg-ground">
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 space-y-5">
        <section className="card px-5 sm:px-6 py-5">
          <SchoolLogoEditor logoUrl={logoUrlFor(staff.schoolId, school?.logoUpdatedAt ?? null)}>
            <h2 className="font-display font-semibold text-ink">School logo</h2>
            <p className="text-sm text-ink-soft mt-0.5">
              Shown in the top bar for you, your teachers and your pupils.
            </p>
          </SchoolLogoEditor>
        </section>

        <section className="space-y-4 min-w-0">
          <h2 className="font-display text-lg font-semibold text-ink">Your years</h2>

          {years.length === 0 ? (
            <div className="card p-10 text-center">
              <p className="font-display text-lg font-semibold text-ink">
                No teachers or pupils in any year yet
              </p>
              <p className="text-ink-soft text-sm mt-1.5 max-w-sm mx-auto">
                Create a teacher and choose the years they take, then add your pupils.
              </p>
            </div>
          ) : (
            years.map((year) => (
              <div key={year.id} className="card px-5 sm:px-6 py-5 flex items-center gap-4 flex-wrap">
                <span className="w-11 h-11 rounded-full bg-brand-tint text-brand grid place-items-center font-display font-semibold shrink-0">
                  {year.name.match(/\d+/)?.[0] ?? year.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="font-display font-semibold text-ink">{year.name}</p>
                  <p className="text-xs text-ink-faint mt-0.5">
                    {year.studentCount} {year.studentCount === 1 ? "pupil" : "pupils"}
                  </p>
                </div>
                <span className="ml-auto flex items-center gap-1.5 flex-wrap justify-end">
                  {year.teachers.length === 0 ? (
                    <span className="chip bg-warm-tint text-warm border-warm/25">No teacher</span>
                  ) : (
                    year.teachers.map((t) => (
                      <Link
                        key={t.id}
                        href={`/school/teachers?edit=${t.id}`}
                        className="chip bg-brand-tint text-brand border-brand/20 hover:border-brand transition"
                      >
                        {t.name}
                      </Link>
                    ))
                  )}
                  <Link
                    href={`/school/pupils?year=${encodeURIComponent(year.id)}`}
                    className="btn-quiet ml-1 px-3 py-1.5 text-xs whitespace-nowrap"
                  >
                    Pupils
                  </Link>
                </span>
              </div>
            ))
          )}

          <div className="flex flex-wrap gap-3">
            <Link href="/school/teachers" className="btn-quiet inline-block px-4 py-2.5 text-sm">
              + Add a teacher
            </Link>
            <Link href="/school/pupils" className="btn-quiet inline-block px-4 py-2.5 text-sm">
              + Add a pupil
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
