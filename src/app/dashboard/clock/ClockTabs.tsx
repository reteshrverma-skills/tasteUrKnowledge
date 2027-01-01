"use client";

import { useState, type KeyboardEvent } from "react";
import { LearningClock } from "./LearningClock";
import { TimeDifference } from "./TimeDifference";

const TABS = [
  { id: "clock", label: "Learn the Clock", hint: "Drag the big hand or the small hand and watch the time change." },
  { id: "difference", label: "Time Difference", hint: "Move the hands or fill in the boxes to find out how long it is from the start to the end." },
] as const;

type TabId = (typeof TABS)[number]["id"];

/** The Clock page's two tabs. Each keeps what the child set while the other is open. */
export function ClockTabs() {
  const [tab, setTab] = useState<TabId>("clock");
  // Drawn only once opened: it starts from today's date, which the server must not guess.
  const [opened, setOpened] = useState(false);

  const choose = (id: TabId) => {
    setTab(id);
    if (id === "difference") setOpened(true);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const next = TABS.find((t) => t.id !== tab)!;
    choose(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };

  return (
    <div className="space-y-5">
      <div className="card px-5 pt-3 pb-4">
        <div role="tablist" aria-label="Clock" onKeyDown={onKeyDown} className="flex gap-1 border-b border-line">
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
        <p className="mt-3 text-sm text-ink-soft">{TABS.find((t) => t.id === tab)!.hint}</p>
      </div>

      <div id="panel-clock" role="tabpanel" aria-labelledby="tab-clock" hidden={tab !== "clock"}>
        <LearningClock />
      </div>
      <div id="panel-difference" role="tabpanel" aria-labelledby="tab-difference" hidden={tab !== "difference"}>
        {opened && <TimeDifference />}
      </div>
    </div>
  );
}
