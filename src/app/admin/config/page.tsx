import Link from "next/link";
import { redirect } from "next/navigation";
import { WelcomeCard } from "@/app/dashboard/StudentHome";
import { getSession } from "@/lib/auth";
import { CONFIG_ITEMS } from "../config-items";

/** Admin: one place for the settings of every kind of test, practice round and duel. */
export default async function ConfigPage() {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");

  return (
    <>
      <WelcomeCard eyebrow="SETTINGS" title="Config Test/Practice">
        Choose what to set up: mock papers, internal tests, practice rounds or duels.
      </WelcomeCard>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CONFIG_ITEMS.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className="card group block h-full p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
              <span className="block font-semibold text-ink group-hover:text-brand transition">{item.label}</span>
              <span className="mt-1 block text-sm text-ink-soft">{item.blurb}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
