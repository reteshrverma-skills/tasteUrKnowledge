import Link from "next/link";
import { redirect } from "next/navigation";
import { WelcomeCard } from "@/app/dashboard/StudentHome";
import { getSession } from "@/lib/auth";
import { listAccounts } from "@/lib/admin-password";
import { CreateDirectorForm } from "../director-accounts/CreateDirectorForm";

/**
 * Admin-only: create other admin accounts and see who has one. An admin has
 * every admin tool, so this is for people who run the platform.
 */
export default async function AdminAccountsPage() {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");

  const admins = await listAccounts("ADMIN");

  return (
    <>
      <Link href="/admin" className="inline-block text-sm font-medium text-ink-soft hover:text-brand transition">
        ← Back to dashboard
      </Link>
      <WelcomeCard eyebrow="ACCOUNTS" title="Admin accounts">
        An admin can use every admin tool: question review, students, passwords, papers and statistics.
        Only create one for someone who runs the platform.
      </WelcomeCard>

      <section className="card p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-ink mb-4">Create an admin</h2>
        <CreateDirectorForm
          endpoint="/api/admin/admin-accounts"
          button="Create admin"
          createdNote="They log in on the normal login page and land on the admin home."
        />
      </section>

      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h2 className="font-display text-lg font-semibold text-ink">Current admins ({admins.length})</h2>
          <Link href="/admin/passwords?type=admin" className="text-sm font-medium text-brand hover:underline">
            Change an admin&apos;s password
          </Link>
        </div>
        <ul className="divide-y divide-line">
          {admins.map((a) => (
            <li key={a.id} className="py-2.5 flex justify-between gap-4 text-sm">
              <span className="text-ink">
                {a.name}
                {a.id === session.userId && <span className="text-ink-faint"> (you)</span>}
              </span>
              <span className="text-ink-soft">
                {a.profileName}
                {!a.isActive && " · inactive"}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
