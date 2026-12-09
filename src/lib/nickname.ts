import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export * from "./nickname-rules";

/**
 * True when someone other than `exceptId` already has this nickname, ignoring
 * case. The unique index (migration 071) is the final word; this gives a
 * friendly message first.
 */
export async function nicknameTaken(name: string, exceptId?: number): Promise<boolean> {
  const found = await prisma.userProfile.findFirst({
    where: {
      nickName: { equals: name, mode: "insensitive" },
      ...(exceptId !== undefined ? { id: { not: BigInt(exceptId) } } : {}),
    },
    select: { id: true },
  });
  return found !== null;
}

/** A save that lost a race for the same nickname, caught by the unique index. */
export function isNicknameClash(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (error.code === "P2002") return JSON.stringify(error.meta ?? {}).includes("nickName");
  // A unique expression index can surface as a raw database error instead.
  return error.message.includes("userProfile_nickName_lower_key");
}

export const NICKNAME_TAKEN = "That nickname is already taken - please choose another";
