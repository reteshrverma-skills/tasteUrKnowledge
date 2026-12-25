import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Runs a status change as this admin, so the gsQuestionsStatusTracker
 * trigger (migration 083) records who made it: the admin id is set for this
 * transaction only, then the change runs on the same connection.
 */
export async function asAdmin<T>(adminId: number, change: Prisma.PrismaPromise<T>): Promise<T> {
  const [, result] = await prisma.$transaction([
    prisma.$queryRaw`SELECT set_config('app.admin_id', ${String(adminId)}, true)`,
    change,
  ]);
  return result;
}
