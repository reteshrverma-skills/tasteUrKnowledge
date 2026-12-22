import { prisma } from "@/lib/prisma";
import { forgetAccountCache } from "@/lib/auth";
import { displayName } from "@/lib/english";

/**
 * Reviewers (migration 079): student logins that test content before it is
 * approved. Admins turn the switch on or off on /admin/reviewers, for
 * students in their own programme.
 */

export interface ReviewerRow {
  id: number;
  name: string;
  profileName: string;
  isReviewer: boolean;
}

const SELECT = { id: true, profileName: true, fName: true, mName: true, lName: true, isReviewer: true } as const;

function rowOf(r: { id: bigint; profileName: string; fName: string | null; mName: string | null; lName: string | null; isReviewer: boolean }): ReviewerRow {
  return { id: Number(r.id), name: displayName(r), profileName: r.profileName, isReviewer: r.isReviewer };
}

/** The programme's Reviewers, and - with a search - students matching it by name or user ID. */
export async function reviewerLists(programme: string, search: string) {
  const base = { userType: "STUDENT" as const, programmeCode: programme, isActive: true };
  const q = search.trim();
  const [reviewers, matches] = await Promise.all([
    prisma.userProfile.findMany({ where: { ...base, isReviewer: true }, select: SELECT, orderBy: { profileName: "asc" } }),
    q.length >= 2
      ? prisma.userProfile.findMany({
          where: {
            ...base,
            isReviewer: false,
            OR: [
              { profileName: { contains: q, mode: "insensitive" } },
              { fName: { contains: q, mode: "insensitive" } },
              { lName: { contains: q, mode: "insensitive" } },
              { nickName: { contains: q, mode: "insensitive" } },
            ],
          },
          select: SELECT,
          orderBy: { profileName: "asc" },
          take: 20,
        })
      : Promise.resolve([]),
  ]);
  return { reviewers: reviewers.map(rowOf), matches: matches.map(rowOf) };
}

/** Turns the switch on or off for one student in the programme. False when no such student. */
export async function setReviewer(programme: string, studentId: number, on: boolean): Promise<boolean> {
  const { count } = await prisma.userProfile.updateMany({
    where: { id: BigInt(studentId), userType: "STUDENT", programmeCode: programme },
    data: { isReviewer: on },
  });
  if (count) forgetAccountCache(studentId);
  return count > 0;
}
