import type { Metadata } from "next";
import { LearningClock } from "./LearningClock";

export const metadata: Metadata = { title: "Learn the Clock" };

/** Learn the Clock: move the hands and read the time. Nothing is saved. */
export default function ClockPage() {
  return (
    <div className="min-h-screen bg-ground">
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="card p-5">
          <h1 className="font-display text-xl font-semibold text-ink">Learn the Clock</h1>
          <p className="mt-1 text-sm text-ink-soft">Drag the big hand or the small hand and watch the time change.</p>
        </div>
        <LearningClock />
      </main>
    </div>
  );
}
