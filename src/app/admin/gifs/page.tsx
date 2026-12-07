import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { REPORT_SUBJECTS } from "@/lib/reported-questions";
import { gifUsage, GIF_FOLDERS, type GifUsage } from "@/lib/gif-cleanup";
import { DeleteUnusedGifs } from "./DeleteUnusedGifs";

/** Unused names listed on the page before "and N more". */
const SHOWN = 60;

const num = (n: number) => n.toLocaleString("en-GB");

/**
 * Admin: the answer walk-through GIFs in Azure, per subject, and which of them
 * no question uses any more (questions removed from the bank leave their GIF
 * behind). Those can be deleted; a GIF in use cannot.
 */
export default async function AdminGifsPage() {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");

  const usage = await Promise.all(
    REPORT_SUBJECTS.map(async (s) => {
      try {
        return { ...s, usage: await gifUsage(s.key), failed: false };
      } catch (error) {
        console.error(`GIF usage for ${s.key}:`, error);
        return { ...s, usage: null as GifUsage | null, failed: true };
      }
    })
  );

  return (
    <>
      <div className="card p-5">
        <h1 className="font-display text-xl font-semibold text-ink">Answer GIFs</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Walk-through GIFs stored in Azure. When questions are removed from a bank, their GIFs stay behind
          unused; delete them here to free the space. A GIF that any question still uses is never deleted.
        </p>
      </div>

      {usage.map(({ key, label, usage: u, failed }) => (
        <section key={key} className="card p-5 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-ink">{label}</h2>
            <span className="text-xs text-ink-faint">{GIF_FOLDERS[key]}</span>
          </div>

          {failed || !u ? (
            <p className="text-sm text-poor">Could not read the GIF storage - refresh to try again.</p>
          ) : (
            <>
              <p className="text-sm text-ink-soft">
                <strong className="text-ink tabular">{num(u.inAzure)}</strong> in Azure ·{" "}
                <strong className="text-ink tabular">{num(u.inUse)}</strong> in use ·{" "}
                <strong className={`tabular ${u.unused.length ? "text-poor" : "text-ink"}`}>
                  {num(u.unused.length)}
                </strong>{" "}
                unused
              </p>
              {u.unused.length > 0 && (
                <>
                  <p className="text-xs text-ink-faint break-words">
                    {u.unused
                      .slice(0, SHOWN)
                      .map((n) => n.slice(GIF_FOLDERS[key].length))
                      .join(", ")}
                    {u.unused.length > SHOWN && ` and ${num(u.unused.length - SHOWN)} more`}
                  </p>
                  <DeleteUnusedGifs subject={key} label={label} count={u.unused.length} />
                </>
              )}
            </>
          )}
        </section>
      ))}
    </>
  );
}
