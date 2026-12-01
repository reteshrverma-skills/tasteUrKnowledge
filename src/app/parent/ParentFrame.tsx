import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { childrenOf } from "./parent-home";

/**
 * The frame of a parent's inner pages (Children Profile, edit a child, home
 * login, Profile), under the layout's profile banner.
 *
 * With `kids`, the parent's children are listed down the left - the one being
 * looked at highlighted - and the page fills the right. Without it, the page
 * sits alone at a readable width.
 */
export async function ParentFrame({
  children,
  kids,
}: {
  children: React.ReactNode;
  /** Show the children column; the studentId open on the right, or "add". */
  kids?: number | "add";
}) {
  const session = await getSession();
  if (!session || session.userType !== "PARENT") redirect("/login");

  const back = (
    <Link href="/parent" className="inline-block text-sm font-medium text-ink-soft hover:text-brand transition">
      ← Back to dashboard
    </Link>
  );

  if (kids === undefined) {
    return (
      <div className="min-h-screen bg-ground">
        <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6">
          <section className="space-y-4 max-w-3xl">
            {back}
            {children}
          </section>
        </main>
      </div>
    );
  }

  const list = await childrenOf(session.userId);

  return (
    <div className="min-h-screen bg-ground">
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 space-y-4">
        {back}
        <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)] items-start">
          <nav aria-label="Your children" className="card p-3 lg:sticky lg:top-20">
            <p className="eyebrow px-2 pt-1 pb-2">Your children</p>
            <ul className="space-y-1">
              {list.map((c) => {
                const active = c.studentId === kids;
                return (
                  <li key={c.studentId}>
                    <Link
                      href={
                        c.schoolName
                          ? `/parent/children/${c.studentId}/home-login`
                          : `/parent/children/${c.studentId}`
                      }
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-lg px-2 py-2 transition ${
                        active ? "bg-brand-tint" : "hover:bg-ground"
                      }`}
                    >
                      <span
                        className={`w-9 h-9 shrink-0 rounded-full grid place-items-center font-display font-semibold ${
                          active ? "bg-brand text-white" : "bg-brand-tint text-brand"
                        }`}
                      >
                        {c.name.charAt(0).toUpperCase()}
                      </span>
                      <span className="min-w-0">
                        <span className={`block truncate text-sm font-semibold ${active ? "text-brand" : "text-ink"}`}>
                          {c.name}
                        </span>
                        <span className="block truncate text-xs text-ink-faint">
                          {c.schoolName ?? c.yearName ?? c.profileName}
                          {!c.isActive ? " · Inactive" : ""}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Link
              href="/parent/children"
              aria-current={kids === "add" ? "page" : undefined}
              className={`mt-2 block rounded-lg border border-dashed px-3 py-2 text-center text-sm font-medium transition ${
                kids === "add"
                  ? "border-brand bg-brand-tint text-brand"
                  : "border-line-strong text-ink-soft hover:border-brand hover:text-brand"
              }`}
            >
              + Add a child
            </Link>
          </nav>

          <section className="space-y-4 min-w-0">{children}</section>
        </div>
      </main>
    </div>
  );
}
