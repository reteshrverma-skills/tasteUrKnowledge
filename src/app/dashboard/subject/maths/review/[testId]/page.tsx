import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { mathsTestReview } from "@/lib/maths";
import { sanitiseFigure } from "@/lib/nvr";
import { TestReview, presentOptions } from "../../../TestReview";

/** Review of one past Maths round, opened from a score chip on the picker. */
export default async function MathsTestReviewPage({
  params,
}: {
  params: Promise<{ testId: string }>;
}) {
  const { testId } = await params;

  const session = await getSession();
  if (!session) redirect("/login");

  const id = Number(testId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const test = await mathsTestReview(id, session.userId);
  if (!test) notFound();

  return (
    <TestReview
      backHref={`/dashboard/subject/maths${
        test.stage
          ? `?level=${encodeURIComponent(test.stage)}`
          : ""
      }`}
      backLabel="Maths"
      title={test.subTopic || test.topic || "Maths test"}
      test={test}
      isTopicTest={!test.subTopic && Boolean(test.topic)}
      retryHref={`/quiz/maths?${new URLSearchParams({
        ...(test.topic ? { topic: test.topic } : {}),
        ...(test.subTopic ? { subTopic: test.subTopic } : {}),
        level: test.stage ?? "",
      })}`}
      flagSubject="maths"
      questions={test.questions.map((row) => ({
        id: Number(row.id),
        quest: row.question.quest,
        // Stripped of anything executable, as the quiz route does.
        stemFigure: row.question.imageSvg
          ? sanitiseFigure(row.question.imageSvg)
          : null,
        options: presentOptions(row.question),
        chosen: row.chosenOption,
        right: row.correctOption ?? row.question.ansChoice,
        isRight: row.isAnsRight,
        explanation: row.question.explanation,
        flagged: row.flaggedUnclear,
        gifUrl: row.hasGif ? `/api/maths/gif/${row.id}` : null,
      }))}
    />
  );
}
