import Link from "next/link";
import { redirect } from "next/navigation";
import { SidePanel, WelcomeCard } from "@/app/dashboard/StudentHome";
import { getSession } from "@/lib/auth";
import { listAccounts } from "@/lib/admin-password";
import { AccountPasswordForm } from "../AccountPasswordForm";
import { CreateAccountForm } from "./CreateAccountForm";

/**
 * Admin-only: create admin and Product Director logins in one place, see who
 * has each, and reset a Product Director's password. (An admin's password is
 * changed under Passwords.)
 */
export default async function StaffAccountsPage() {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");

  const [admins, directors] = await Promise.all([listAccounts("ADMIN"), listAccounts("PRODUCT_DIRECTOR")]);

  // Laid out like the Quick links panel on the admin home.
  const list = (title: string, accounts: typeof admins, empty: string, action?: React.ReactNode) => (
    <SidePanel title={`${title} (${accounts.length})`}>
      {accounts.length === 0 ? (
        <p className="mt-2 text-sm text-ink-faint">{empty}</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {accounts.map((a) => (
            <li key={a.id} className="py-2.5 text-sm">
              <span className="block font-semibold text-ink">
                {a.name}
                {a.id === session.userId && <span className="font-normal text-ink-faint"> (you)</span>}
              </span>
              <span className="block text-xs text-ink-faint">
                @{a.profileName}
                {!a.isActive && " · inactive"}
              </span>
            </li>
          ))}
        </ul>
      )}
      {action}
    </SidePanel>
  );

  return (
    <>
      <Link href="/admin" className="inline-block text-sm font-medium text-ink-soft hover:text-brand transition">
        ← Back to dashboard
      </Link>
      <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)] items-start">
        {/* Left: who has each kind of login. */}
        <aside className="space-y-4 lg:sticky lg:top-20">
          {list(
            "Admins",
            admins,
            "No admin accounts.",
            <Link
              href="/admin/passwords?type=admin"
              className="mt-2 block border-t border-line pt-2.5 text-sm font-medium text-brand hover:underline"
            >
              Change an admin&apos;s password
            </Link>
          )}
          {list("Product Directors", directors, "No Product Director accounts yet.")}
        </aside>

        {/* Right: create, and reset a Product Director's password. */}
        <section className="space-y-4 min-w-0">
          <WelcomeCard eyebrow="ACCOUNTS" title="Admin & Product Director accounts">
            An admin can use every admin tool, so only create one for someone who runs the platform. A Product
            Director only sees read-only platform statistics.
          </WelcomeCard>

          <section className="card p-5 sm:p-6">
            <h2 className="font-display text-lg font-semibold text-ink mb-4">Create an account</h2>
            <CreateAccountForm />
          </section>

          {directors.length > 0 && (
            <section className="card p-5 sm:p-6">
              <h2 className="font-display text-lg font-semibold text-ink mb-4">
                Change a Product Director&apos;s password
              </h2>
              <AccountPasswordForm accounts={directors} endpoint="/api/admin/director-password" noun="product director" />
            </section>
          )}
        </section>
      </div>
    </>
  );
}
