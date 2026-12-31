import { randomInt } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { normaliseOption } from "@/lib/tracker";
import { entitlementColumnFor } from "@/lib/student";
import {
  BASE_POINTS,
  DAILY_DUEL_LIMIT,
  EXPIRY_HOURS,
  GRACE_MS,
  DuelError,
  duelName,
  isUniqueClash,
  newCode,
  outcomeOf,
  type AnswerResult,
  type DuelListState,
  type DuelQuestion,
  type DuelReviewItem,
  type DuelSummary,
  type NextStep,
} from "@/lib/duel-common";
import {
  MATHS_DUEL_STAGES,
  mathsDuelStage,
  mathsSpeedBonus,
  planTotal,
  type MathsDuelStage,
} from "@/lib/maths-duel-config";
import { buildMathsDuel, type MathsDuelQuestion } from "@/lib/maths-duel-questions";
import { latestRules, rulesOf } from "@/lib/maths-duel-rules";

/**
 * Maths Duel: two students answer the same times-table questions, each in
 * their own time, and the higher score wins (equal scores: the faster total
 * time). Tables in migration 089; the rules in maths-duel-rules.ts.
 *
 * It plays exactly like Word Duel (word-duel.ts) - friend codes, random
 * matching, challenges, rematch, release, 48-hour expiry, server timing -
 * with one difference: there is no question bank. A duel keeps a random seed
 * and the server rebuilds its questions from it whenever they are needed.
 * The seed is never sent to the browser.
 */

export { DAILY_DUEL_LIMIT, BASE_POINTS, MAX_BONUS, DuelError, normaliseCode, type DuelListState } from "@/lib/duel-common";

/** The stages a duel can be played at, in ladder order. */
export const mathsDuelStages = (): string[] => MATHS_DUEL_STAGES.map((s) => s.stage);

/** The stage's name as stored; refuses an unknown one. */
function checkedStage(stage: string): string {
  const match = mathsDuelStage(stage);
  if (!match) throw new DuelError("Pick a stage to play at");
  return match.stage;
}

/** The rules a stored duel was made with. */
async function stageOf(duel: { stage: string; generatorVersion: number }): Promise<MathsDuelStage> {
  const rules = await rulesOf(duel.generatorVersion);
  return mathsDuelStage(duel.stage, rules) ?? rules.stages[0];
}

/** A duel's questions, rebuilt from its seed. */
async function questionsOf(duel: { seed: bigint; stage: string; generatorVersion: number }): Promise<MathsDuelQuestion[]> {
  const { plan } = await rulesOf(duel.generatorVersion);
  return buildMathsDuel(duel.seed, await stageOf(duel), plan);
}

async function checkDailyLimit(studentId: bigint) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const count = await prisma.gsDuelMathsPlayer.count({ where: { studentId, joinedAt: { gte: since } } });
  if (count >= DAILY_DUEL_LIMIT) {
    throw new DuelError(`You have played ${DAILY_DUEL_LIMIT} Maths Duels today - come back tomorrow!`, 429);
  }
}

/** A new duel with its seats filled, retrying on the rare code clash. */
async function createDuel(
  kind: "friend" | "random",
  programme: string,
  stage: string,
  studentIds: bigint[]
): Promise<bigint> {
  const { version, rules } = await latestRules();
  const settings = mathsDuelStage(stage, rules) ?? rules.stages[0];
  for (let attempt = 0; ; attempt++) {
    try {
      const duel = await prisma.gsDuelMaths.create({
        data: {
          code: newCode(),
          kind,
          programmeCode: programme,
          stage: settings.stage,
          // Random, not the clock: the clock can be read off the duel's
          // expiry time, and the seed would give the answers away.
          seed: BigInt(randomInt(1, 2 ** 47)),
          generatorVersion: version,
          questionCount: planTotal(rules.plan),
          questionSeconds: settings.seconds,
          createdBy: studentIds[0],
          expiresAt: new Date(Date.now() + EXPIRY_HOURS * 60 * 60 * 1000),
          players: { create: studentIds.map((studentId, i) => ({ studentId, seat: i + 1 })) },
        },
        select: { id: true },
      });
      return duel.id;
    } catch (error) {
      if (!isUniqueClash(error) || attempt >= 4) throw error;
    }
  }
}

/** Starts a friend duel at a stage; the friend joins with its code. */
export async function startFriendDuel(studentId: number, programme: string, stage: string) {
  const id = BigInt(studentId);
  const level = checkedStage(stage);
  await checkDailyLimit(id);
  return createDuel("friend", programme, level, [id]);
}

/** Random duels this student could join right now, matching playRandomDuel. */
function joinableWhere(programme: string, studentId: bigint): Prisma.GsDuelMathsWhereInput {
  return {
    kind: "random",
    status: "open",
    programmeCode: programme,
    expiresAt: { gt: new Date(Date.now() + 60 * 60 * 1000) },
    players: { none: { OR: [{ seat: 2 }, { studentId }] } },
  };
}

/** Takes seat 2 in the first of these duels still free; null if none is. */
async function takeSeat(duels: { id: bigint }[], studentId: bigint): Promise<bigint | null> {
  for (const duel of duels) {
    try {
      await prisma.gsDuelMathsPlayer.create({ data: { duelId: duel.id, studentId, seat: 2 } });
      return duel.id;
    } catch (error) {
      // Someone else took the seat a moment ago: try the next one.
      if (!isUniqueClash(error)) throw error;
    }
  }
  return null;
}

/**
 * Joins the oldest random duel waiting at this stage - one another student
 * has already played - or starts one for the next student who picks it.
 */
export async function playRandomDuel(studentId: number, programme: string, stage: string) {
  const id = BigInt(studentId);
  const level = checkedStage(stage);
  await checkDailyLimit(id);
  const waiting = await prisma.gsDuelMaths.findMany({
    where: { ...joinableWhere(programme, id), stage: level },
    orderBy: { createdAt: "asc" },
    take: 5,
    select: { id: true },
  });
  return (await takeSeat(waiting, id)) ?? createDuel("random", programme, level, [id]);
}

/** How many other students are waiting for an opponent, per stage. */
export async function waitingByStage(programme: string, studentId: number): Promise<Record<string, number>> {
  const rows = await prisma.gsDuelMaths.groupBy({
    by: ["stage", "createdBy"],
    where: joinableWhere(programme, BigInt(studentId)),
  });
  const counts: Record<string, number> = {};
  for (const r of rows) counts[r.stage] = (counts[r.stage] ?? 0) + 1;
  return counts;
}

/** Joins a friend's duel by its code, at the friend's stage. */
export async function joinDuelByCode(studentId: number, programme: string, code: string) {
  const id = BigInt(studentId);
  const duel = await prisma.gsDuelMaths.findUnique({
    where: { code },
    select: {
      id: true,
      kind: true,
      status: true,
      programmeCode: true,
      expiresAt: true,
      players: { select: { studentId: true, seat: true } },
    },
  });
  if (!duel || duel.kind !== "friend" || duel.programmeCode !== programme) {
    throw new DuelError("No duel has that code", 404);
  }
  if (duel.players.some((p) => p.studentId === id)) return duel.id;
  if (duel.status !== "open" || duel.expiresAt <= new Date()) throw new DuelError("That duel has ended");
  if (duel.players.some((p) => p.seat === 2)) throw new DuelError("That duel already has two players");
  await checkDailyLimit(id);
  try {
    await prisma.gsDuelMathsPlayer.create({ data: { duelId: duel.id, studentId: id, seat: 2 } });
  } catch (error) {
    if (isUniqueClash(error)) throw new DuelError("That duel already has two players");
    throw error;
  }
  return duel.id;
}

/** A new duel between the same two players, at the same stage. */
export async function rematch(studentId: number, programme: string, duelId: bigint) {
  const id = BigInt(studentId);
  const duel = await prisma.gsDuelMaths.findFirst({
    where: { id: duelId, programmeCode: programme, players: { some: { studentId: id } } },
    select: { stage: true, players: { select: { studentId: true } } },
  });
  const opponent = duel?.players.find((p) => p.studentId !== id);
  if (!duel || !opponent) throw new DuelError("There is no one to play a rematch with", 404);
  await checkDailyLimit(id);
  return createDuel("friend", programme, checkedStage(duel.stage), [id, opponent.studentId]);
}

export interface StagePlayer {
  id: number;
  name: string;
  /** Has a duel at this stage waiting for an opponent: playing joins it. */
  waiting: boolean;
}

/** Most players listed for one stage. */
const PLAYER_LIST_LIMIT = 60;

/**
 * The players a student can challenge at one stage: those waiting for an
 * opponent first, then other students in the programme who have the stage
 * open and a nickname (only nicknames are ever shown).
 */
export async function stagePlayers(
  programme: string,
  studentId: number,
  stage: string,
  search = ""
): Promise<StagePlayer[]> {
  const level = checkedStage(stage);
  const q = search.trim().slice(0, 20);
  const nameMatch = q ? { contains: q, mode: "insensitive" as const } : undefined;
  const me = BigInt(studentId);
  const column = entitlementColumnFor(level);

  const [waitingDuels, students] = await Promise.all([
    prisma.gsDuelMaths.findMany({
      where: {
        ...joinableWhere(programme, me),
        stage: level,
        createdBy: { not: null },
        ...(nameMatch ? { creator: { nickName: nameMatch } } : {}),
      },
      orderBy: { createdAt: "asc" },
      select: { createdBy: true, creator: { select: { nickName: true } } },
    }),
    prisma.userProfile.findMany({
      where: {
        id: { not: me },
        userType: "STUDENT",
        isActive: true,
        programmeCode: programme,
        nickName: nameMatch ?? { not: null },
        ...(column ? { studentDetails: { [column]: true } } : {}),
      },
      orderBy: { nickName: "asc" },
      take: PLAYER_LIST_LIMIT,
      select: { id: true, nickName: true },
    }),
  ]);

  const list = new Map<string, StagePlayer>();
  for (const d of waitingDuels) {
    const key = String(d.createdBy);
    if (!list.has(key)) list.set(key, { id: Number(d.createdBy), name: duelName(d.creator?.nickName), waiting: true });
  }
  for (const s of students) {
    const key = String(s.id);
    if (!list.has(key)) list.set(key, { id: Number(s.id), name: duelName(s.nickName), waiting: false });
  }
  return [...list.values()];
}

/**
 * Starts a duel against the chosen player at a stage: joins their waiting
 * duel if they have one, goes back to an open duel the two already share
 * there, or else starts a new one with both seated.
 */
export async function challengePlayer(studentId: number, programme: string, stage: string, opponentId: number) {
  const me = BigInt(studentId);
  const them = BigInt(opponentId);
  if (me === them) throw new DuelError("You can't duel yourself");
  const level = checkedStage(stage);

  const opponent = await prisma.userProfile.findFirst({
    where: { id: them, userType: "STUDENT", isActive: true, programmeCode: programme },
    select: { id: true },
  });
  if (!opponent) throw new DuelError("That player can't be found", 404);

  const shared = await prisma.gsDuelMaths.findFirst({
    where: {
      status: "open",
      stage: level,
      expiresAt: { gt: new Date() },
      AND: [{ players: { some: { studentId: me } } }, { players: { some: { studentId: them } } }],
    },
    select: { id: true },
  });
  if (shared) return shared.id;

  await checkDailyLimit(me);
  const waiting = await prisma.gsDuelMaths.findMany({
    where: { ...joinableWhere(programme, me), stage: level, createdBy: them },
    orderBy: { createdAt: "asc" },
    take: 3,
    select: { id: true },
  });
  return (await takeSeat(waiting, me)) ?? createDuel("friend", programme, level, [me, them]);
}

// ---------------------------------------------------------------------------
// Playing a turn
// ---------------------------------------------------------------------------

/** Settles a duel whose time is up, and marks one finished when both are. */
async function settle(duelId: bigint) {
  const duel = await prisma.gsDuelMaths.findUnique({
    where: { id: duelId },
    select: {
      status: true,
      expiresAt: true,
      questionCount: true,
      questionSeconds: true,
      players: { select: { id: true, finishedAt: true, _count: { select: { answers: true } } } },
    },
  });
  if (!duel || duel.status !== "open") return;

  const now = new Date();
  const bothFinished = duel.players.length === 2 && duel.players.every((p) => p.finishedAt);
  if (bothFinished) {
    await prisma.gsDuelMaths.updateMany({ where: { id: duelId, status: "open" }, data: { status: "done", finishedAt: now } });
    return;
  }
  if (duel.expiresAt > now) return;

  const bothStarted = duel.players.length === 2 && duel.players.every((p) => p._count.answers > 0);
  if (bothStarted) {
    // Settled on what each answered: a question never reached scores nothing.
    for (const p of duel.players.filter((p) => !p.finishedAt)) await closeTurn(p.id, duel, now);
    await prisma.gsDuelMaths.updateMany({ where: { id: duelId, status: "open" }, data: { status: "done", finishedAt: now } });
  } else {
    await prisma.gsDuelMaths.updateMany({ where: { id: duelId, status: "open" }, data: { status: "expired", finishedAt: now } });
  }
}

type Timing = { questionCount: number; questionSeconds: number };

/** Ends a player's turn: an open question times out, unreached ones count full time. */
async function closeTurn(playerId: bigint, duel: Timing, now: Date) {
  const questionMs = duel.questionSeconds * 1000;
  const open = await prisma.gsDuelMathsAnswer.updateMany({
    where: { playerId, answeredAt: null },
    data: { answeredAt: now, timeMs: questionMs },
  });
  const answered = await prisma.gsDuelMathsAnswer.count({ where: { playerId } });
  await prisma.gsDuelMathsPlayer.updateMany({
    where: { id: playerId, finishedAt: null },
    data: {
      finishedAt: now,
      totalMs: { increment: (open.count + Math.max(0, duel.questionCount - answered)) * questionMs },
    },
  });
}

/** Brings any duels this student is in up to date (expiry, both finished). */
export async function settleDuelsFor(studentId: number) {
  const open = await prisma.gsDuelMaths.findMany({
    where: { status: "open", players: { some: { studentId: BigInt(studentId) } } },
    select: { id: true },
  });
  for (const d of open) await settle(d.id);
}

async function seatFor(duelId: bigint, studentId: number) {
  return prisma.gsDuelMathsPlayer.findUnique({
    where: { duelId_studentId: { duelId, studentId: BigInt(studentId) } },
    select: {
      id: true,
      finishedAt: true,
      score: true,
      duel: {
        select: {
          id: true,
          status: true,
          expiresAt: true,
          stage: true,
          seed: true,
          generatorVersion: true,
          questionCount: true,
          questionSeconds: true,
        },
      },
    },
  });
}

/** What the browser is shown: the question and its choices, never the answer. */
function present(q: MathsDuelQuestion | undefined, order: number, total: number, msLeft: number, score: number): DuelQuestion {
  return {
    order,
    total,
    quest: q?.text ?? "This question is no longer available.",
    options: (q?.options ?? []).map((text, i) => ({ label: "ABCDE"[i], text })),
    msLeft: Math.max(0, Math.round(msLeft)),
    score,
  };
}

/**
 * The player's current question: the one already open if its time has not
 * run out, else the next one, stamped as served now.
 */
export async function nextQuestion(duelId: bigint, studentId: number): Promise<NextStep> {
  await settle(duelId);
  const seat = await seatFor(duelId, studentId);
  if (!seat) throw new DuelError("You are not in this duel", 404);
  if (seat.finishedAt || seat.duel.status !== "open") return { state: "finished" };

  const questions = await questionsOf(seat.duel);
  const total = seat.duel.questionCount;
  const questionMs = seat.duel.questionSeconds * 1000;
  const now = Date.now();
  for (let attempt = 0; attempt < 3; attempt++) {
    const answers = await prisma.gsDuelMathsAnswer.findMany({
      where: { playerId: seat.id },
      orderBy: { questionOrder: "asc" },
      select: { id: true, questionOrder: true, servedAt: true, answeredAt: true },
    });
    const open = answers.find((a) => !a.answeredAt);
    if (open) {
      const elapsed = now - open.servedAt.getTime();
      if (elapsed < questionMs + GRACE_MS) {
        const q = questions[open.questionOrder - 1];
        return { state: "question", question: present(q, open.questionOrder, total, questionMs - elapsed, seat.score) };
      }
      await timeOut(seat.id, open.id, questionMs);
      continue;
    }
    const order = answers.length + 1;
    if (order > total) {
      await closeTurn(seat.id, seat.duel, new Date());
      await settle(duelId);
      return { state: "finished" };
    }
    try {
      await prisma.gsDuelMathsAnswer.create({ data: { playerId: seat.id, questionOrder: order } });
    } catch (error) {
      // A double request served it already: loop round and show that one.
      if (isUniqueClash(error)) continue;
      throw error;
    }
    const player = await prisma.gsDuelMathsPlayer.findUnique({ where: { id: seat.id }, select: { score: true } });
    return { state: "question", question: present(questions[order - 1], order, total, questionMs, player?.score ?? 0) };
  }
  throw new DuelError("Please try again");
}

async function timeOut(playerId: bigint, answerId: bigint, questionMs: number) {
  const { count } = await prisma.gsDuelMathsAnswer.updateMany({
    where: { id: answerId, answeredAt: null },
    data: { answeredAt: new Date(), timeMs: questionMs },
  });
  if (count) await prisma.gsDuelMathsPlayer.update({ where: { id: playerId }, data: { totalMs: { increment: questionMs } } });
}

/** Grades the open question against the rebuilt set, on the server's clock. */
export async function answerQuestion(
  duelId: bigint,
  studentId: number,
  order: number,
  option: unknown
): Promise<AnswerResult> {
  const seat = await seatFor(duelId, studentId);
  if (!seat) throw new DuelError("You are not in this duel", 404);
  if (seat.finishedAt || seat.duel.status !== "open") throw new DuelError("Your turn has finished");

  const open = await prisma.gsDuelMathsAnswer.findUnique({
    where: { playerId_questionOrder: { playerId: seat.id, questionOrder: order } },
    select: { id: true, servedAt: true, answeredAt: true },
  });
  if (!open || open.answeredAt) throw new DuelError("That question has already been answered", 409);

  const questionMs = seat.duel.questionSeconds * 1000;
  const now = new Date();
  const elapsed = now.getTime() - open.servedAt.getTime();
  const timedOut = elapsed > questionMs + GRACE_MS;
  const chosen = timedOut ? null : normaliseOption(typeof option === "string" ? option : null);
  const question = (await questionsOf(seat.duel))[order - 1];
  const isCorrect = chosen !== null && chosen === question?.correct;
  const timeMs = Math.min(elapsed, questionMs);
  const points = isCorrect ? BASE_POINTS + mathsSpeedBonus(await stageOf(seat.duel), elapsed) : 0;

  // Only the first answer counts, even if two arrive together.
  const { count } = await prisma.gsDuelMathsAnswer.updateMany({
    where: { id: open.id, answeredAt: null },
    data: { answeredAt: now, chosenOption: chosen, isCorrect, points, timeMs },
  });
  if (!count) throw new DuelError("That question has already been answered", 409);

  const player = await prisma.gsDuelMathsPlayer.update({
    where: { id: seat.id },
    data: { score: { increment: points }, correct: { increment: isCorrect ? 1 : 0 }, totalMs: { increment: timeMs } },
    select: { score: true },
  });
  if (order >= seat.duel.questionCount) {
    await closeTurn(seat.id, seat.duel, now);
    await settle(duelId);
  }
  return { isCorrect, timedOut, points, score: player.score };
}

// ---------------------------------------------------------------------------
// Results, lists and the record
// ---------------------------------------------------------------------------

/** The student's Maths Duels, newest first, and their won / lost / drawn record. */
export async function myDuels(studentId: number, take = 30) {
  await settleDuelsFor(studentId);
  const id = BigInt(studentId);
  const seats = await prisma.gsDuelMathsPlayer.findMany({
    where: { studentId: id },
    orderBy: { joinedAt: "desc" },
    select: {
      finishedAt: true,
      score: true,
      totalMs: true,
      _count: { select: { answers: true } },
      duel: {
        select: {
          id: true,
          stage: true,
          kind: true,
          code: true,
          status: true,
          createdAt: true,
          expiresAt: true,
          players: {
            select: { studentId: true, score: true, totalMs: true, student: { select: { nickName: true } } },
          },
        },
      },
    },
  });

  const record = { won: 0, lost: 0, drawn: 0 };
  const duels: DuelSummary[] = seats.map((seat) => {
    const d = seat.duel;
    const them = d.players.find((p) => p.studentId !== id) ?? null;
    let state: DuelListState;
    if (d.status === "done" && them) {
      state = outcomeOf(seat, them);
      record[state]++;
    } else if (d.status === "expired") state = "expired";
    else state = seat.finishedAt ? "waiting" : "your_turn";
    return {
      id: Number(d.id),
      stage: d.stage,
      kind: d.kind,
      code: d.code,
      opponent: them ? duelName(them.student.nickName) : null,
      state,
      myScore: seat.score,
      // The opponent's score stays hidden until the duel is over.
      theirScore: d.status === "done" && them ? them.score : null,
      createdAt: d.createdAt,
      expiresAt: d.expiresAt,
      canRelease: state === "your_turn" && seat._count.answers === 0,
    };
  });
  return { record, duels: duels.slice(0, take) };
}

/**
 * One duel as this student sees it. Null when they are not in it. The
 * opponent's score and the right answers are shown only once the duel is
 * over, so answers cannot be passed to a friend who has not played yet.
 */
export async function duelView(duelId: bigint, studentId: number) {
  await settle(duelId);
  const id = BigInt(studentId);
  const duel = await prisma.gsDuelMaths.findFirst({
    where: { id: duelId, players: { some: { studentId: id } } },
    select: {
      id: true,
      code: true,
      kind: true,
      stage: true,
      seed: true,
      generatorVersion: true,
      status: true,
      expiresAt: true,
      questionCount: true,
      questionSeconds: true,
      players: {
        orderBy: { seat: "asc" },
        select: {
          id: true,
          studentId: true,
          finishedAt: true,
          score: true,
          correct: true,
          totalMs: true,
          student: { select: { nickName: true } },
        },
      },
    },
  });
  if (!duel) return null;

  const me = duel.players.find((p) => p.studentId === id)!;
  const them = duel.players.find((p) => p.studentId !== id) ?? null;
  const over = duel.status !== "open";
  const outcome = duel.status === "done" && them ? outcomeOf(me, them) : null;

  let review: DuelReviewItem[] = [];
  if (over) {
    const answers = await prisma.gsDuelMathsAnswer.findMany({
      where: { playerId: me.id },
      orderBy: { questionOrder: "asc" },
      select: { questionOrder: true, chosenOption: true, isCorrect: true },
    });
    const byOrder = new Map(answers.map((a) => [a.questionOrder, a]));
    const questions = await questionsOf(duel);
    const textOf = (q: MathsDuelQuestion, letter: string | null) =>
      letter ? (q.options["ABCDE".indexOf(letter)] ?? null) : null;
    // Every question not answered right, including any never reached.
    review = questions.flatMap((q, i) => {
      const a = byOrder.get(i + 1);
      if (a?.isCorrect) return [];
      const chosen = a?.chosenOption ?? null;
      return [
        {
          order: i + 1,
          quest: q.text,
          chosenOption: chosen,
          chosenText: textOf(q, chosen),
          correctOption: q.correct,
          correctText: textOf(q, q.correct),
          explanation: q.explanation,
        },
      ];
    });
  }

  return {
    id: Number(duel.id),
    code: duel.code,
    kind: duel.kind,
    stage: duel.stage,
    status: duel.status as "open" | "done" | "expired",
    expiresAt: duel.expiresAt,
    total: duel.questionCount,
    questionSeconds: duel.questionSeconds,
    outcome,
    me: { finished: Boolean(me.finishedAt), score: me.score, correct: me.correct, totalMs: me.totalMs },
    opponent: them
      ? {
          name: duelName(them.student.nickName),
          finished: Boolean(them.finishedAt),
          ...(duel.status === "done" ? { score: them.score, correct: them.correct, totalMs: them.totalMs } : {}),
        }
      : null,
    review,
  };
}

/**
 * Gives up a duel the student has not started (no question served yet).
 * With an opponent, the duel goes back to the shared pool at its stage for
 * anyone to pick - its 48 hours start again, and the opponent keeps seat 1 -
 * so their turn is not wasted. Alone, the duel is closed as expired.
 * Works as Word Duel's releaseDuel: the empty seat (no answers) is removed.
 */
export async function releaseDuel(studentId: number, duelId: bigint) {
  const me = BigInt(studentId);
  const duel = await prisma.gsDuelMaths.findUnique({
    where: { id: duelId },
    select: {
      status: true,
      expiresAt: true,
      players: { select: { id: true, studentId: true, seat: true, finishedAt: true, _count: { select: { answers: true } } } },
    },
  });
  const mine = duel?.players.find((p) => p.studentId === me);
  if (!duel || !mine) throw new DuelError("You are not in this duel", 404);
  if (duel.status !== "open" || duel.expiresAt <= new Date()) throw new DuelError("This duel has already ended");
  if (mine.finishedAt || mine._count.answers > 0) throw new DuelError("You have already started this duel");
  const other = duel.players.find((p) => p.studentId !== me);

  if (!other) {
    await prisma.gsDuelMaths.updateMany({
      where: { id: duelId, status: "open" },
      data: { status: "expired", finishedAt: new Date() },
    });
    return;
  }
  await prisma.$transaction([
    // Only while it is still empty: an answer arriving at the same moment wins.
    prisma.gsDuelMathsPlayer.deleteMany({ where: { id: mine.id, finishedAt: null, answers: { none: {} } } }),
    ...(other.seat === 1 ? [] : [prisma.gsDuelMathsPlayer.update({ where: { id: other.id }, data: { seat: 1 } })]),
    prisma.gsDuelMaths.update({
      where: { id: duelId },
      data: {
        kind: "random",
        createdBy: other.studentId,
        expiresAt: new Date(Date.now() + EXPIRY_HOURS * 60 * 60 * 1000),
      },
    }),
  ]);
}
