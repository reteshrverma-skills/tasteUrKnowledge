import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession, isReviewer } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { allowedLevels } from "@/lib/student";
import { playableStory } from "@/lib/story-cloze";
import { StoryPlay } from "./StoryPlay";

/** One Story Cloze to play. */
export default async function StoryPage({ params }: { params: Promise<{ storyId: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const { storyId } = await params;
  if (!/^\d{1,18}$/.test(storyId)) notFound();
  const [access, reviewer] = await Promise.all([allowedLevels(session), isReviewer(session)]);
  const story = await playableStory(BigInt(storyId), programmeOf(session), access, reviewer);
  if (!story) notFound();

  return (
    <div className="min-h-screen bg-ground">
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 space-y-4">
        <Link
          href={`/dashboard/stories?level=${encodeURIComponent(story.stage)}`}
          className="inline-block text-sm font-medium text-ink-soft hover:text-brand transition"
        >
          ← Story Cloze
        </Link>
        <StoryPlay story={story} canCheck={session.userType === "STUDENT"} />
      </main>
    </div>
  );
}
