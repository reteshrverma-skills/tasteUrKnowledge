import Link from "next/link";

export interface FrameItem {
  id: number;
  name: string;
  /** The smaller line under the name. */
  line: string;
  href: string;
  isActive: boolean;
  /** Practising on a classroom device right now. */
  inSession?: boolean;
}

/**
 * The frame of the Teachers and Pupils pages, like the parent's Children page:
 * everyone listed down the left - the one being edited highlighted - with the
 * add or edit form on the right. A long list scrolls inside its own card, so
 * the form stays in reach.
 */
export function SchoolFrame({
  title,
  items,
  selected,
  emptyText,
  addHref,
  addLabel,
  filter,
  children,
}: {
  title: string;
  items: FrameItem[];
  /** The id open on the right; undefined while adding. */
  selected?: number;
  emptyText: string;
  addHref: string;
  addLabel: string;
  /** Shown above the list, e.g. the Year chips. */
  filter?: React.ReactNode;
  children: React.ReactNode;
}) {
  const adding = selected === undefined;
  return (
    <div className="min-h-screen bg-ground">
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 space-y-4">
        <Link
          href="/school"
          className="inline-block text-sm font-medium text-ink-soft hover:text-brand transition"
        >
          ← Back to dashboard
        </Link>
        {filter}
        <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)] items-start">
          <nav
            aria-label={title}
            className="card p-3 flex flex-col max-h-80 lg:max-h-[calc(100vh-7rem)] lg:sticky lg:top-24"
          >
            <p className="eyebrow px-2 pt-1 pb-2">
              {title} ({items.length})
            </p>
            {items.length === 0 && <p className="px-2 pb-1 text-sm text-ink-faint">{emptyText}</p>}
            <ul className="space-y-1 overflow-y-auto min-h-0">
              {items.map((item) => {
                const active = item.id === selected;
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      scroll={false}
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
                        {item.name.charAt(0).toUpperCase()}
                      </span>
                      <span className="min-w-0">
                        <span
                          className={`block truncate text-sm font-semibold ${active ? "text-brand" : "text-ink"}`}
                        >
                          {item.name}
                        </span>
                        <span className="block truncate text-xs text-ink-faint">
                          {!item.isActive && <span className="text-poor">Inactive · </span>}
                          {item.inSession && <span className="text-good">Practising now · </span>}
                          {item.line}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Link
              href={addHref}
              scroll={false}
              aria-current={adding ? "page" : undefined}
              className={`mt-2 shrink-0 block rounded-lg border border-dashed px-3 py-2 text-center text-sm font-medium transition ${
                adding
                  ? "border-brand bg-brand-tint text-brand"
                  : "border-line-strong text-ink-soft hover:border-brand hover:text-brand"
              }`}
            >
              {addLabel}
            </Link>
          </nav>

          <section className="space-y-4 min-w-0">{children}</section>
        </div>
      </main>
    </div>
  );
}
