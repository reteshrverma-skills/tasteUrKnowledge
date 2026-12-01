"use client";

import { useState } from "react";

const TABS = [
  { id: "practice", label: "Practice Progress" },
  { id: "mock", label: "Mock Test Progress" },
] as const;

type TabId = (typeof TABS)[number]["id"];

/**
 * Grammar School Progress: Practice Progress and Mock Test Progress as two tabs. Both
 * panels arrive with the page, so switching is instant; ?tab=mock in the
 * address opens on Mock Test Progress and switching keeps the address in step.
 */
export function ProgressTabs({
  initial,
  practice,
  mock,
}: {
  initial: TabId;
  practice: React.ReactNode;
  mock: React.ReactNode;
}) {
  const [tab, setTab] = useState<TabId>(initial);

  const choose = (id: TabId) => {
    setTab(id);
    const url = new URL(window.location.href);
    if (id === "practice") url.searchParams.delete("tab");
    else url.searchParams.set("tab", id);
    window.history.replaceState(window.history.state, "", url);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const i = TABS.findIndex((t) => t.id === tab);
    const next = TABS[(i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length];
    choose(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Progress" onKeyDown={onKeyDown} className="flex gap-1 border-b border-line">
        {TABS.map((t) => {
          const active = t.id === tab;
          return (
            <button
              key={t.id}
              id={`tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`panel-${t.id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => choose(t.id)}
              className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                active ? "border-brand text-brand" : "border-transparent text-ink-soft hover:text-ink"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div id="panel-practice" role="tabpanel" aria-labelledby="tab-practice" hidden={tab !== "practice"}>
        {practice}
      </div>
      <div id="panel-mock" role="tabpanel" aria-labelledby="tab-mock" hidden={tab !== "mock"}>
        {mock}
      </div>
    </div>
  );
}
