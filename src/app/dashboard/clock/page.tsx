import type { Metadata } from "next";
import { ClockTabs } from "./ClockTabs";

export const metadata: Metadata = { title: "Learn the Clock" };

/** Clock: move the hands and read the time, or find the difference between two dates and times. Nothing is saved. */
export default function ClockPage() {
  return (
    <div className="min-h-screen bg-ground">
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6">
        <h1 className="sr-only">Clock</h1>
        <ClockTabs />
      </main>
    </div>
  );
}
