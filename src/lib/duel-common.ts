import { randomInt } from "node:crypto";
import { Prisma } from "@prisma/client";

/**
 * What Word Duel (word-duel.ts) and Maths Duel (maths-duel.ts) share: the
 * points, the limits, join codes, the refusals a student reads, and how a
 * winner is decided. No database access here.
 */

export const BASE_POINTS = 10;
export const MAX_BONUS = 5;
export const EXPIRY_HOURS = 48;
/** Duels a student can join in 24 hours - counted per game, not across both. */
export const DAILY_DUEL_LIMIT = 10;
/** Allowance for the network on top of the visible timer. */
export const GRACE_MS = 2000;

export const OPTION_LETTERS = ["A", "B", "C", "D", "E"] as const;

/** No 0/O or 1/I, so a code read aloud is not misheard. */
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function newCode(): string {
  return Array.from({ length: 6 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join("");
}

export function normaliseCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  return /^[A-Z0-9]{6}$/.test(code) ? code : null;
}

export function isUniqueClash(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/** A refusal a student can read. */
export class DuelError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

/** What an opponent is shown as: their nickname, never a real name. */
export function duelName(nickName: string | null | undefined): string {
  return nickName?.trim() || "Mystery player";
}

export type Outcome = "won" | "lost" | "drawn";

/** Higher score wins; equal scores, the faster total time. */
export function outcomeOf(me: { score: number; totalMs: number }, them: { score: number; totalMs: number }): Outcome {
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
  /** Their turn, not started yet: they may release it. */
  canRelease: boolean;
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

export interface AnswerResult {
  isCorrect: boolean;
  timedOut: boolean;
  points: number;
  score: number;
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
