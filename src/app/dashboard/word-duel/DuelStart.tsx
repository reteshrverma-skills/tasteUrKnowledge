"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { DuelBase } from "./duel-base";

interface Player {
  id: number;
  name: string;
  waiting: boolean;
}

/**
 * Pick a stage, then either:
 *  - Play now: join a duel waiting at that stage (it then disappears for
 *    everyone else), or start one any student picking that stage can join;
 *  - Invite a friend: pick a player by nickname and send them the duel.
 */
export function DuelStart({
  stages,
  waiting,
  base = "word-duel",
}: {
  stages: string[];
  waiting: Record<string, number>;
  /** Which duel: its API is /api/{base}, its pages /dashboard/{base}. */
  base?: DuelBase;
}) {
  const router = useRouter();
  const [stage, setStage] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [players, setPlayers] = useState<Player[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  function pickStage(s: string) {
    setStage(s);
    setInviting(false);
    setPlayers(null);
    setError(null);
  }

  async function start(body: Record<string, unknown>, key: string) {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch(`/api/${base}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      router.push(`/dashboard/${base}/${data.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setBusy(null);
    }
  }

  function openInvite() {
    setInviting(true);
    setSearch("");
    setError(null);
  }

  // The invite list, searched as the student types (after a short pause).
  useEffect(() => {
    if (!stage || !inviting) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const query = new URLSearchParams({ stage, q: search.trim() });
        const res = await fetch(`/api/${base}/players?${query}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Could not load the players");
        if (!cancelled) setPlayers(data.players);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Could not load the players");
          setPlayers([]);
        }
      }
    }, search ? 300 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [stage, inviting, search, base]);

  const n = stage ? (waiting[stage] ?? 0) : 0;

  return (
    <div className="space-y-4">
      <div>
        <p className="label mb-2">1. Pick a stage</p>
        <div className="flex flex-wrap gap-2">
          {stages.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={s === stage}
              onClick={() => pickStage(s)}
              className={`chip chip-lg border transition ${
                s === stage ? "bg-brand text-white border-brand" : "bg-surface text-ink border-line-strong hover:border-brand"
              }`}
            >
              {s}
              {(waiting[s] ?? 0) > 0 && (
                <span className={`ml-1.5 text-xs ${s === stage ? "text-white/80" : "text-good"}`}>
                  ● {waiting[s]} waiting
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {stage && (
        <div>
          <p className="label mb-2">2. How do you want to play?</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => start({ mode: "random", stage }, "random")}
              className="btn-primary px-5 py-2 text-sm"
            >
              {busy === "random" ? "Finding…" : "Play now"}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              aria-expanded={inviting}
              onClick={openInvite}
              className="btn-quiet px-5 py-2 text-sm"
            >
              Invite a friend
            </button>
          </div>
          <p className="mt-2 text-xs text-ink-faint">
            {n > 0
              ? `Play now joins one of the ${n} ${n === 1 ? "student" : "students"} waiting at ${stage}.`
              : `Play now starts a ${stage} duel - the next student to pick ${stage} plays you.`}
          </p>
        </div>
      )}

      {stage && inviting && (
        <div className="rounded-xl border border-line bg-ground/50 p-4">
          <label className="block text-sm mb-3">
            <span className="label">Invite a friend at {stage}</span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value.slice(0, 20))}
              placeholder="Type your friend's nickname"
              autoComplete="off"
              className="field mt-1.5 w-full sm:w-72"
            />
          </label>
          {players === null ? (
            <p className="text-sm text-ink-soft">Loading players…</p>
          ) : players.length === 0 ? (
            <p className="text-sm text-ink-soft">
              {search.trim() ? `No player at ${stage} called "${search.trim()}".` : `No other players at ${stage} yet.`}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2 max-h-60 overflow-y-auto">
              {players.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={busy !== null}
                  onClick={() => start({ mode: "challenge", stage, opponentId: p.id }, `p${p.id}`)}
                  className="chip chip-lg border bg-surface text-ink border-line-strong hover:border-brand transition disabled:opacity-60"
                >
                  {busy === `p${p.id}` ? "Inviting…" : p.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {error && <p className="text-sm text-poor">{error}</p>}
    </div>
  );
}
