import { prisma } from "@/lib/prisma";
import { deleteBlob, listBlobNames } from "@/lib/blob-storage";
import { GIF_CONTAINER } from "@/lib/answer-gif";
import type { ReportSubject } from "@/lib/reported-questions";

/**
 * Answer walk-through GIFs in Azure that no question uses any more - left
 * behind when questions are removed from a bank. Only these can be deleted:
 * a GIF that any question's ansGif names (in any programme) is never touched.
 */

/** Where each subject's GIFs live in the container. */
export const GIF_FOLDERS: Record<ReportSubject, string> = {
  maths: "grammar11/maths/",
  vr: "grammar11/vr/",
  nvr: "grammar11/nvr/",
};

/** Every blob path a question in this bank uses, whatever its programme. */
async function usedPaths(subject: ReportSubject): Promise<Set<string>> {
  const args = { where: { ansGif: { startsWith: GIF_FOLDERS[subject] } }, select: { ansGif: true } };
  const rows =
    subject === "maths"
      ? await prisma.gsMathsQuestion.findMany(args)
      : subject === "vr"
      ? await prisma.gsVrQuestion.findMany(args)
      : await prisma.gsNvrQuestion.findMany(args);
  return new Set(rows.flatMap((r) => (r.ansGif ? [r.ansGif.trim()] : [])));
}

export interface GifUsage {
  inAzure: number;
  inUse: number;
  /** In Azure, used by no question; sorted by question number. */
  unused: string[];
}

export async function gifUsage(subject: ReportSubject): Promise<GifUsage> {
  const [names, used] = await Promise.all([
    listBlobNames(GIF_FOLDERS[subject], GIF_CONTAINER),
    usedPaths(subject),
  ]);
  const number = (name: string) => Number(name.match(/(\d+)\.\w+$/)?.[1] ?? Infinity);
  const unused = names.filter((n) => !used.has(n)).sort((a, b) => number(a) - number(b) || a.localeCompare(b));
  return { inAzure: names.length, inUse: names.length - unused.length, unused };
}

/**
 * Deletes this subject's unused GIFs. The list is worked out again here, not
 * taken from the browser, so a GIF a question still uses can never go.
 */
export async function deleteUnusedGifs(subject: ReportSubject): Promise<{ deleted: number; failed: number }> {
  const { unused } = await gifUsage(subject);
  let deleted = 0;
  let failed = 0;
  // A few at a time, so hundreds do not open hundreds of connections at once.
  for (let i = 0; i < unused.length; i += 10) {
    const results = await Promise.allSettled(unused.slice(i, i + 10).map((n) => deleteBlob(n, GIF_CONTAINER)));
    for (const r of results) {
      if (r.status === "fulfilled") deleted++;
      else {
        failed++;
        console.error("GIF not deleted:", r.reason);
      }
    }
  }
  return { deleted, failed };
}
