import type { TimeSpent, TimeSubject } from "@/lib/time-spent";

const PERIODS = [
  { key: "today", label: "Today" },
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
] as const;

const SUBJECTS: { name: TimeSubject; bar: string }[] = [
  { name: "English", bar: "bg-master" },
  { name: "Maths", bar: "bg-explorer" },
  { name: "Verbal", bar: "bg-good" },
  { name: "Non-Verbal", bar: "bg-challenger" },
];

type SubjectStyle = { tile: string; mark: string };

/** "0m", "45m", "1h 05m". */
function duration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

/**
 * Practice time per subject for today, this week and this month: a heading
 * and one card per subject, laid out like "Pick a subject for practice".
 */
export function TimeSpentPanel({
  time,
  styles,
}: {
  time: TimeSpent;
  /** The subject cards' icon tile and mark, so both rows match. */
  styles: Record<string, SubjectStyle>;
}) {
  const totals = PERIODS.map((p) => SUBJECTS.reduce((n, s) => n + time[p.key][s.name], 0));
  // Bars share one scale, the longest time in any period, so they compare at a glance.
  // Early in a month the week can be longer than the month: it began in the last one.
  const most = Math.max(...PERIODS.flatMap((p) => SUBJECTS.map((s) => time[p.key][s.name])), 1);

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="time-spent" className="font-display text-lg font-semibold text-ink">
          Time spent practising
        </h2>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">
          {PERIODS.map((p, i) => (
            <span key={p.key}>
              {p.label}: <strong className="text-ink tabular">{duration(totals[i])}</strong>
            </span>
          ))}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-labelledby="time-spent">
        {SUBJECTS.map((s) => {
          const style = styles[s.name];
          return (
            <article key={s.name} className="card p-5 flex flex-col">
              <div className="flex items-center gap-3">
                {style && (
                  <span
                    className={`w-12 h-12 shrink-0 rounded-xl grid place-items-center font-display text-base font-semibold ${style.tile}`}
                    aria-hidden="true"
                  >
                    {style.mark}
                  </span>
                )}
                <h3 className="font-semibold text-ink">{s.name}</h3>
              </div>
              <div className="mt-4 space-y-3">
                {PERIODS.map((p) => (
                  <div key={p.key}>
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="text-ink-soft">{p.label}</span>
                      <span className="font-semibold text-brand tabular">{duration(time[p.key][s.name])}</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-line" aria-hidden>
                      <div
                        className={`h-1.5 rounded-full ${s.bar}`}
                        style={{ width: `${(time[p.key][s.name] / most) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
