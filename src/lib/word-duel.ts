import { randomInt } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { drawByMix, mixTotal, questionMix } from "@/lib/question-mix";
import { vrQuestText } from "@/lib/vr-wording";
import { normaliseOption } from "@/lib/tracker";
import { entitlementColumnFor, sortDifficulties } from "@/lib/student";

/**
 * Word Duel: two students answer the same 10 approved Verbal Synonyms /
 * Antonyms questions, each in their own time, and the higher score wins
 * (equal scores: the faster total time). Tables in migration 073.
 *
 * Every question is timed by the server: it is stamped when served and when
 * answered, so a slow network or a paused tab never earns extra time, and a
 * question left open past its time counts as wrong. Leaving mid-turn keeps
 * the answers given; a turn can never be replayed.
 *
 * A duel expires EXPIRY_HOURS after it was created. If by then both players
 * have started, it is settled on what they answered; otherwise it is
 * expired and counts for nobody.
 */

export const QUESTION_SECONDS = 15;
const QUESTION_MS = QUESTION_SECONDS * 1000;
/** Allowance for the network on top of the visible timer. */
const GRACE_MS = 2000;
export const BASE_POINTS = 10;
export const MAX_BONUS = 5;
/**
 * The speed bonus for a right answer, by how quickly it came: within 2s +5
 * (15 points), 4s +4, 6s +3, 8s +2; any slower, no bonus (10 points).
 */
export const SPEED_BONUS = [
  { withinSeconds: 2, bonus: 5 },
  { withinSeconds: 4, bonus: 4 },
  { withinSeconds: 6, bonus: 3 },
  { withinSeconds: 8, bonus: 2 },
] as const;

export function speedBonus(elapsedMs: number): number {
  return SPEED_BONUS.find((s) => elapsedMs <= s.withinSeconds * 1000)?.bonus ?? 0;
}
export const EXPIRY_HOURS = 48;
export const DAILY_DUEL_LIMIT = 10;
/** How many recent duels a new set tries not to repeat questions from. */
const RECENT_DUELS = 5;

const OPTION_LETTERS = ["A", "B", "C", "D", "E"] as const;

/** The published Synonyms and Antonyms questions of one programme. */
function poolWhere(programme: string, stage?: string): Prisma.GsVrQuestionWhereInput {
  return {
    programmeCode: programme,
    ...(stage ? { stage: { equals: stage, mode: "insensitive" } } : {}),
    // The bank's vocabulary topic ("Vocabulary & Word Relationships"), and
    // only its Synonyms and Antonyms subtopics.
    topic: { contains: "vocabulary", mode: "insensitive" },
    OR: [
      { subTopic: { startsWith: "synonym", mode: "insensitive" } },
      { subTopic: { startsWith: "antonym", mode: "insensitive" } },
    ],
    // Published only (migration 088), as in Verbal practice.
    status: "P",
  };
}

/** How many questions a new duel has: the Word Duel mix added up. */
export async function duelSize(): Promise<number> {
  return mixTotal(await questionMix("duel"));
}

/** Stages with enough approved questions for a duel, in ladder order. */
export async function duelStages(programme: string): Promise<string[]> {
  const [rows, size] = await Promise.all([
    prisma.gsVrQuestion.groupBy({
      by: ["stage"],
      where: poolWhere(programme),
      _count: { _all: true },
    }),
    duelSize(),
  ]);
  return sortDifficulties(rows.flatMap((r) => (r.stage && r._count._all >= size ? [r.stage] : [])));
}

/**
 * A fresh set of questions, avoiding the student's recent duels where the
 * pool allows. Null when the stage has too few approved questions.
 */
async function pickQuestions(programme: string, stage: string, studentId: bigint): Promise<bigint[] | null> {
  const [pool, recent] = await Promise.all([
    prisma.gsVrQuestion.findMany({ where: poolWhere(programme, stage), select: { id: true, difficultyLevel: true } }),
    prisma.gsVrDuelPlayer.findMany({
      where: { studentId },
      orderBy: { joinedAt: "desc" },
      take: RECENT_DUELS,
      select: { duel: { select: { questionIds: true } } },
    }),
  ]);
  // How many, and how hard: the admin's Word Duel mix (question-mix.ts).
  const mix = await questionMix("duel");
  const size = mixTotal(mix);
  if (pool.length < size) return null;
  const seen = new Set(recent.flatMap((r) => r.duel.questionIds.map(String)));
  const fresh = pool.filter((q) => !seen.has(String(q.id)));
  const from = fresh.length >= size ? fresh : pool;
  return drawByMix(from, mix).map((q) => q.id);
}

/** No 0/O or 1/I, so a code read aloud is not misheard. */
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function newCode(): string {
  return Array.from({ length: 6 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join("");
}

export function normaliseCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  return /^[A-Z0-9]{6}$/.test(code) ? code : null;
}

function isUniqueClash(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/** A refusal a student can read. */
export class DuelError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

async function checkDailyLimit(studentId: bigint) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const count = await prisma.gsVrDuelPlayer.count({ where: { studentId, joinedAt: { gte: since } } });
  if (count >= DAILY_DUEL_LIMIT) {
    throw new DuelError(`You have played ${DAILY_DUEL_LIMIT} duels today - come back tomorrow!`, 429);
  }
}

/** A new duel with its seats filled, retrying on the rare code clash. */
async function createDuel(
  kind: "friend" | "random",
  programme: string,
  stage: string,
  studentIds: bigint[]
): Promise<bigint> {
  const questionIds = await pickQuestions(programme, stage, studentIds[0]);
  if (!questionIds) throw new DuelError("There are not enough questions at that stage yet");
  for (let attempt = 0; ; attempt++) {
    try {
      const duel = await prisma.gsVrDuel.create({
        data: {
          code: newCode(),
          kind,
          programmeCode: programme,
          stage,
          questionIds,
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
  await checkDailyLimit(id);
  return createDuel("friend", programme, await checkedStage(programme, stage), [id]);
}

/**
 * Joins the oldest random duel waiting at this stage, or starts one for the
 * next random player when none is waiting.
 */
export async function playRandomDuel(studentId: number, programme: string, stage: string) {
  const id = BigInt(studentId);
  await checkDailyLimit(id);
  const level = await checkedStage(programme, stage);
  const waiting = await prisma.gsVrDuel.findMany({
    where: { ...joinableWhere(programme, id), stage: level },
    orderBy: { createdAt: "asc" },
    take: 5,
    select: { id: true },
  });
  for (const duel of waiting) {
    try {
      await prisma.gsVrDuelPlayer.create({ data: { duelId: duel.id, studentId: id, seat: 2 } });
      return duel.id;
    } catch (error) {
      // Someone else took the seat a moment ago: try the next one.
      if (!isUniqueClash(error)) throw error;
    }
  }
  return createDuel("random", programme, level, [id]);
}

/** Random duels this student could join right now, matching playRandomDuel. */
function joinableWhere(programme: string, studentId: bigint): Prisma.GsVrDuelWhereInput {
  return {
    kind: "random",
    status: "open",
    programmeCode: programme,
    expiresAt: { gt: new Date(Date.now() + 60 * 60 * 1000) },
    players: { none: { OR: [{ seat: 2 }, { studentId }] } },
  };
}

/** How many other students are waiting for an opponent, per stage. */
export async function waitingByStage(programme: string, studentId: number): Promise<Record<string, number>> {
  const rows = await prisma.gsVrDuel.groupBy({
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
  const duel = await prisma.gsVrDuel.findUnique({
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
    await prisma.gsVrDuelPlayer.create({ data: { duelId: duel.id, studentId: id, seat: 2 } });
  } catch (error) {
    if (isUniqueClash(error)) throw new DuelError("That duel already has two players");
    throw error;
  }
  return duel.id;
}

/** A new duel between the same two players, at the same stage. */
export async function rematch(studentId: number, programme: string, duelId: bigint) {
  const id = BigInt(studentId);
  const duel = await prisma.gsVrDuel.findFirst({
    where: { id: duelId, programmeCode: programme, players: { some: { studentId: id } } },
    select: { stage: true, players: { select: { studentId: true } } },
  });
  const opponent = duel?.players.find((p) => p.studentId !== id);
  if (!duel || !opponent) throw new DuelError("There is no one to play a rematch with", 404);
  await checkDailyLimit(id);
  return createDuel("friend", programme, duel.stage, [id, opponent.studentId]);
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
  const level = await checkedStage(programme, stage);
  const q = search.trim().slice(0, 20);
  const nameMatch = q ? { contains: q, mode: "insensitive" as const } : undefined;
  const me = BigInt(studentId);
  const column = entitlementColumnFor(level);

  const [waitingDuels, students] = await Promise.all([
    prisma.gsVrDuel.findMany({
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
  const level = await checkedStage(programme, stage);

  const opponent = await prisma.userProfile.findFirst({
    where: { id: them, userType: "STUDENT", isActive: true, programmeCode: programme },
    select: { id: true },
  });
  if (!opponent) throw new DuelError("That player can't be found", 404);

  const shared = await prisma.gsVrDuel.findFirst({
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
  const waiting = await prisma.gsVrDuel.findMany({
    where: { ...joinableWhere(programme, me), stage: level, createdBy: them },
    orderBy: { createdAt: "asc" },
    take: 3,
    select: { id: true },
  });
  for (const duel of waiting) {
    try {
      await prisma.gsVrDuelPlayer.create({ data: { duelId: duel.id, studentId: me, seat: 2 } });
      return duel.id;
    } catch (error) {
      if (!isUniqueClash(error)) throw error;
    }
  }
  return createDuel("friend", programme, level, [me, them]);
}

async function checkedStage(programme: string, stage: string): Promise<string> {
  const stages = await duelStages(programme);
  const match = stages.find((s) => s.toLowerCase() === stage.trim().toLowerCase());
  if (!match) throw new DuelError("There are not enough questions at that stage yet");
  return match;
}

// ---------------------------------------------------------------------------
// Playing a turn
// ---------------------------------------------------------------------------

/** Settles a duel whose time is up, and marks one finished when both are. */
async function settle(duelId: bigint) {
  const duel = await prisma.gsVrDuel.findUnique({
    where: { id: duelId },
    select: {
      status: true,
      expiresAt: true,
      players: { select: { id: true, finishedAt: true, _count: { select: { answers: true } } } },
    },
  });
  if (!duel || duel.status !== "open") return;

  const now = new Date();
  const bothFinished = duel.players.length === 2 && duel.players.every((p) => p.finishedAt);
  if (bothFinished) {
    await prisma.gsVrDuel.updateMany({ where: { id: duelId, status: "open" }, data: { status: "done", finishedAt: now } });
    return;
  }
  if (duel.expiresAt > now) return;

  const bothStarted = duel.players.length === 2 && duel.players.every((p) => p._count.answers > 0);
  if (bothStarted) {
    // Settled on what each answered: a question never reached scores nothing.
    for (const p of duel.players.filter((p) => !p.finishedAt)) await closeTurn(p.id, now);
    await prisma.gsVrDuel.updateMany({ where: { id: duelId, status: "open" }, data: { status: "done", finishedAt: now } });
  } else {
    await prisma.gsVrDuel.updateMany({ where: { id: duelId, status: "open" }, data: { status: "expired", finishedAt: now } });
  }
}

/** Ends a player's turn: an open question times out, unreached ones count full time. */
async function closeTurn(playerId: bigint, now: Date) {
  const open = await prisma.gsVrDuelAnswer.updateMany({
    where: { playerId, answeredAt: null },
    data: { answeredAt: now, timeMs: QUESTION_MS },
  });
  const [answered, player] = await Promise.all([
    prisma.gsVrDuelAnswer.count({ where: { playerId } }),
    prisma.gsVrDuelPlayer.findUnique({ where: { id: playerId }, select: { duel: { select: { questionIds: true } } } }),
  ]);
  const total = player?.duel.questionIds.length ?? answered;
  await prisma.gsVrDuelPlayer.updateMany({
    where: { id: playerId, finishedAt: null },
    data: {
      finishedAt: now,
      totalMs: { increment: (open.count + Math.max(0, total - answered)) * QUESTION_MS },
    },
  });
}

/** Brings any duels this student is in up to date (expiry, both finished). */
export async function settleDuelsFor(studentId: number) {
  const open = await prisma.gsVrDuel.findMany({
    where: { status: "open", players: { some: { studentId: BigInt(studentId) } } },
    select: { id: true },
  });
  for (const d of open) await settle(d.id);
}

async function seatFor(duelId: bigint, studentId: number) {
  return prisma.gsVrDuelPlayer.findUnique({
    where: { duelId_studentId: { duelId, studentId: BigInt(studentId) } },
    select: {
      id: true,
      finishedAt: true,
      duel: { select: { id: true, status: true, expiresAt: true, questionIds: true } },
    },
  });
}

export interface DuelQuestion {
  order: number;
  total: number;
  quest: string;
  options: { label: string; text: string }[];
  msLeft: number;
  score: number;
}

export type NextStep = { state: "question"; question: DuelQuestion } | { state: "finished" };

/**
 * The player's current question: the one already open if its time has not
 * run out, else the next one, stamped as served now.
 */
export async function nextQuestion(duelId: bigint, studentId: number): Promise<NextStep> {
  await settle(duelId);
  const seat = await seatFor(duelId, studentId);
  if (!seat) throw new DuelError("You are not in this duel", 404);
  if (seat.finishedAt || seat.duel.status !== "open") return { state: "finished" };

  const now = Date.now();
  for (let attempt = 0; attempt < 3; attempt++) {
    const answers = await prisma.gsVrDuelAnswer.findMany({
      where: { playerId: seat.id },
      orderBy: { questionOrder: "asc" },
      select: { id: true, questionOrder: true, questionId: true, servedAt: true, answeredAt: true },
    });
    const open = answers.find((a) => !a.answeredAt);
    if (open) {
      const elapsed = now - open.servedAt.getTime();
      if (elapsed < QUESTION_MS + GRACE_MS) {
        return { state: "question", question: await present(seat.id, open.questionOrder, open.questionId, QUESTION_MS - elapsed, seat.duel.questionIds.length) };
      }
      await timeOut(seat.id, open.id);
      continue;
    }
    const order = answers.length + 1;
    if (order > seat.duel.questionIds.length) {
      await closeTurn(seat.id, new Date());
      await settle(duelId);
      return { state: "finished" };
    }
    const questionId = seat.duel.questionIds[order - 1];
    try {
      await prisma.gsVrDuelAnswer.create({ data: { playerId: seat.id, questionOrder: order, questionId } });
    } catch (error) {
      // A double request served it already: loop round and show that one.
      if (isUniqueClash(error)) continue;
      throw error;
    }
    return { state: "question", question: await present(seat.id, order, questionId, QUESTION_MS, seat.duel.questionIds.length) };
  }
  throw new DuelError("Please try again");
}

async function timeOut(playerId: bigint, answerId: bigint) {
  const { count } = await prisma.gsVrDuelAnswer.updateMany({
    where: { id: answerId, answeredAt: null },
    data: { answeredAt: new Date(), timeMs: QUESTION_MS },
  });
  if (count) await prisma.gsVrDuelPlayer.update({ where: { id: playerId }, data: { totalMs: { increment: QUESTION_MS } } });
}

async function present(
  playerId: bigint,
  order: number,
  questionId: bigint,
  msLeft: number,
  total: number
): Promise<DuelQuestion> {
  const [q, player] = await Promise.all([
    prisma.gsVrQuestion.findUnique({
      where: { id: questionId },
      select: { quest: true, subTopic: true, optionA: true, optionB: true, optionC: true, optionD: true, optionE: true },
    }),
    prisma.gsVrDuelPlayer.findUnique({ where: { id: playerId }, select: { score: true } }),
  ]);
  const texts = [q?.optionA, q?.optionB, q?.optionC, q?.optionD, q?.optionE];
  return {
    order,
    total,
    quest: vrQuestText(q?.quest, q?.subTopic) ?? "This question is no longer available.",
    options: OPTION_LETTERS.flatMap((label, i) => (texts[i]?.trim() ? [{ label, text: texts[i]!.trim() }] : [])),
    msLeft: Math.max(0, Math.round(msLeft)),
    score: player?.score ?? 0,
  };
}

export interface AnswerResult {
  isCorrect: boolean;
  timedOut: boolean;
  points: number;
  score: number;
}

/** Grades the open question against the bank, on the server's clock. */
export async function answerQuestion(
  duelId: bigint,
  studentId: number,
  order: number,
  option: unknown
): Promise<AnswerResult> {
  const seat = await seatFor(duelId, studentId);
  if (!seat) throw new DuelError("You are not in this duel", 404);
  if (seat.finishedAt || seat.duel.status !== "open") throw new DuelError("Your turn has finished");

  const open = await prisma.gsVrDuelAnswer.findUnique({
    where: { playerId_questionOrder: { playerId: seat.id, questionOrder: order } },
    select: { id: true, questionId: true, servedAt: true, answeredAt: true },
  });
  if (!open || open.answeredAt) throw new DuelError("That question has already been answered", 409);

  const now = new Date();
  const elapsed = now.getTime() - open.servedAt.getTime();
  const timedOut = elapsed > QUESTION_MS + GRACE_MS;
  const chosen = timedOut ? null : normaliseOption(typeof option === "string" ? option : null);
  const bank = await prisma.gsVrQuestion.findUnique({ where: { id: open.questionId }, select: { ansChoice: true } });
  const isCorrect = chosen !== null && chosen === normaliseOption(bank?.ansChoice ?? null);
  const timeMs = Math.min(elapsed, QUESTION_MS);
  const points = isCorrect ? BASE_POINTS + speedBonus(elapsed) : 0;

  // Only the first answer counts, even if two arrive together.
  const { count } = await prisma.gsVrDuelAnswer.updateMany({
    where: { id: open.id, answeredAt: null },
    data: { answeredAt: now, chosenOption: chosen, isCorrect, points, timeMs },
  });
  if (!count) throw new DuelError("That question has already been answered", 409);

  const player = await prisma.gsVrDuelPlayer.update({
    where: { id: seat.id },
    data: { score: { increment: points }, correct: { increment: isCorrect ? 1 : 0 }, totalMs: { increment: timeMs } },
    select: { score: true },
  });
  if (order >= seat.duel.questionIds.length) {
    await closeTurn(seat.id, now);
    await settle(duelId);
  }
  return { isCorrect, timedOut, points, score: player.score };
}

// ---------------------------------------------------------------------------
// Results, lists and the record
// ---------------------------------------------------------------------------

/** What an opponent is shown as: their nickname, never a real name. */
export function duelName(nickName: string | null | undefined): string {
  return nickName?.trim() || "Mystery player";
}

export type Outcome = "won" | "lost" | "drawn";

function outcomeOf(me: { score: number; totalMs: number }, them: { score: number; totalMs: number }): Outcome {
  if (me.score !== them.score) return me.score > them.score ? "won" : "lost";
  if (me.totalMs !== them.totalMs) return me.totalMs < them.totalMs ? "won" : "lost";
  return "drawn";
}

export type DuelListState = "your_turn" | "waiting" | "won" | "lost" | "drawn" | "expired";

export interface DuelSummary {
  id: number;
  stage: string;
  kind: string;
  code: string;
  opponent: string | null;
  state: DuelListState;
  myScore: number;
  theirScore: number | null;
  createdAt: Date;
  expiresAt: Date;
  /** Their turn, not started yet: they may release it (see releaseDuel). */
  canRelease: boolean;
}

/** The student's duels, newest first, and their won / lost / drawn record. */
export async function myDuels(studentId: number, take = 30) {
  await settleDuelsFor(studentId);
  const id = BigInt(studentId);
  const seats = await prisma.gsVrDuelPlayer.findMany({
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

export interface DuelReviewItem {
  order: number;
  quest: string;
  chosenOption: string | null;
  chosenText: string | null;
  correctOption: string | null;
  correctText: string | null;
  explanation: string | null;
}

/**
 * One duel as this student sees it. Null when they are not in it. The
 * opponent's score and the words to learn are shown only once the duel is
 * over, so answers cannot be passed to a friend who has not played yet.
 */
export async function duelView(duelId: bigint, studentId: number) {
  await settle(duelId);
  const id = BigInt(studentId);
  const duel = await prisma.gsVrDuel.findFirst({
    where: { id: duelId, players: { some: { studentId: id } } },
    select: {
      id: true,
      code: true,
      kind: true,
      stage: true,
      status: true,
      expiresAt: true,
      questionIds: true,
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
    const wrong = await prisma.gsVrDuelAnswer.findMany({
      where: { playerId: me.id, isCorrect: false },
      orderBy: { questionOrder: "asc" },
      select: { questionOrder: true, questionId: true, chosenOption: true },
    });
    const bank = await prisma.gsVrQuestion.findMany({
      where: { id: { in: wrong.map((w) => w.questionId) } },
      select: {
        id: true,
        quest: true,
        subTopic: true,
        optionA: true,
        optionB: true,
        optionC: true,
        optionD: true,
        optionE: true,
        ansChoice: true,
        explanation: true,
      },
    });
    const byId = new Map(bank.map((q) => [String(q.id), q]));
    const textOf = (q: (typeof bank)[number], letter: string | null) =>
      letter ? (q[`option${letter}` as `option${(typeof OPTION_LETTERS)[number]}`] ?? null) : null;
    review = wrong.flatMap((w) => {
      const q = byId.get(String(w.questionId));
      if (!q) return [];
      const correct = normaliseOption(q.ansChoice);
      return [
        {
          order: w.questionOrder,
          quest: vrQuestText(q.quest, q.subTopic) ?? "",
          chosenOption: w.chosenOption,
          chosenText: textOf(q, w.chosenOption),
          correctOption: correct,
          correctText: textOf(q, correct),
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
    /** This duel's length - fixed when it was made, whatever the mix is now. */
    total: duel.questionIds.length,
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
 *
 * The student's seat is removed: it holds no answers, so nothing is lost.
 */
export async function releaseDuel(studentId: number, duelId: bigint) {
  const me = BigInt(studentId);
  const duel = await prisma.gsVrDuel.findUnique({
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
    await prisma.gsVrDuel.updateMany({
      where: { id: duelId, status: "open" },
      data: { status: "expired", finishedAt: new Date() },
    });
    return;
  }
  await prisma.$transaction([
    // Only while it is still empty: an answer arriving at the same moment wins.
    prisma.gsVrDuelPlayer.deleteMany({ where: { id: mine.id, finishedAt: null, answers: { none: {} } } }),
    ...(other.seat === 1 ? [] : [prisma.gsVrDuelPlayer.update({ where: { id: other.id }, data: { seat: 1 } })]),
    prisma.gsVrDuel.update({
      where: { id: duelId },
      data: {
        kind: "random",
        createdBy: other.studentId,
        expiresAt: new Date(Date.now() + EXPIRY_HOURS * 60 * 60 * 1000),
      },
    }),
  ]);
}
