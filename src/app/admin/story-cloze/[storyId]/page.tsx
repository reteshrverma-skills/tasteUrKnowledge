import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { adminStory } from "@/lib/story-cloze";
import { StoryEditor } from "./StoryEditor";

/** Admin: write, generate, edit, approve or reject one Story Fill-in. "new" starts a blank one. */
export default async function AdminStoryPage({ params }: { params: Promise<{ storyId: string }> }) {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");
  const { storyId } = await params;

  let story = null;
  if (storyId !== "new") {
    if (!/^\d{1,18}$/.test(storyId)) notFound();
    story = await adminStory(BigInt(storyId), programmeOf(session));
    if (!story) notFound();
  }

  return (
    <>
      <Link href="/admin/story-cloze" className="inline-block text-sm font-medium text-ink-soft hover:text-brand transition">
        ← All stories
      </Link>
      <StoryEditor key={story?.id ?? "new"} story={story} aiEnabled={Boolean(process.env.ANTHROPIC_API_KEY)} />
    </>
  );
}
