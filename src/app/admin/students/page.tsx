import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/english";
import { WelcomeCard } from "@/app/dashboard/StudentHome";

/**
 * Admin-only: find a student by login id or name, to open their profile and
 * delete it. Profiles already anonymised ("keep test data") are left out.
 */
export default async function AdminStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; deleted?: string }>;
}) {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");

  const { q: rawQ = "", deleted } = await searchParams;
  const q = rawQ.trim();

  const students = q
    ? await prisma.userProfile.findMany({
        where: {
          userType: "STUDENT",
          NOT: { profileName: { startsWith: "deleted-" } },
          OR: [
            { profileName: { contains: q, mode: "insensitive" } },
            { fName: { contains: q, mode: "insensitive" } },
            { lName: { contains: q, mode: "insensitive" } },
          ],
        },
        orderBy: { profileName: "asc" },
        take: 50,
        select: {
          id: true,
          profileName: true,
          fName: true,
          mName: true,
          lName: true,
          isActive: true,
          school: { select: { name: true } },
        },
      })
    : [];

  return (
    <>
      <Link href="/admin" className="inline-block text-sm font-medium text-ink-soft hover:text-brand transition">
        ← Back to dashboard
      </Link>
      <WelcomeCard eyebrow="ACCOUNTS" title="Delete a student">
        Find the student, open their profile, then choose to keep their test history or erase everything.
      </WelcomeCard>

      {deleted && (
        <p className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800" role="status">
          Student {deleted} was deleted.
        </p>
      )}

      <div className="card p-5 sm:p-6 space-y-4">
        <form className="flex gap-2" action="/admin/students">
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Login id or name"
            aria-label="Search students"
            className="min-w-0 flex-1 px-3 py-2 border border-line-strong rounded-lg focus:ring-2 focus:ring-brand focus:border-transparent"
          />
          <button type="submit" className="btn-primary px-5 py-2">
            Search
          </button>
        </form>

        {q &&
          (students.length === 0 ? (
            <p className="text-sm text-ink-soft">No student matches &ldquo;{q}&rdquo;.</p>
          ) : (
            <ul className="divide-y divide-line">
              {students.map((s) => (
                <li key={String(s.id)}>
                  <Link
                    href={`/admin/students/${s.id}`}
                    className="flex items-center justify-between gap-3 py-2.5 hover:text-brand transition"
                  >
                    <span className="min-w-0">
                      <span className="block font-medium text-ink truncate">{displayName(s)}</span>
                      <span className="block text-xs text-ink-faint">
                        @{s.profileName}
                        {s.school ? ` · ${s.school.name}` : ""}
                        {!s.isActive ? " · Inactive" : ""}
                      </span>
                    </span>
                    <span aria-hidden className="text-ink-faint">
                      →
                    </span>
                  </Link>
                </li>
              ))}
              {students.length === 50 && (
                <li className="py-2.5 text-xs text-ink-faint">Showing the first 50 - narrow the search.</li>
              )}
            </ul>
          ))}
      </div>
    </>
  );
}
