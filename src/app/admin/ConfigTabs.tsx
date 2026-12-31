"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CONFIG_ITEMS } from "./config-items";

/** The tabs across every Config Test/Practice page; the current one is highlighted. */
export function ConfigTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Config Test/Practice" className="card flex flex-wrap items-center gap-2 px-4 py-3">
      <Link href="/admin/config" className="mr-2 text-sm font-semibold text-ink hover:text-brand transition">
        Config Test/Practice
      </Link>
      {CONFIG_ITEMS.map((item) => {
        const active = pathname.startsWith(item.match);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`chip chip-lg ${active ? "bg-brand text-white" : "bg-ground text-ink-soft hover:text-brand"}`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
