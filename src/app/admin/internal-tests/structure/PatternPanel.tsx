"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MAX_NAME } from "@/lib/internal-structure-rules";
import { messageOf, postStructure } from "./save";

interface Pattern {
  code: string;
  name: string;
  isActive: boolean;
}

/** Choose a pattern, rename it, switch it on or off, or copy it to a new one. */
export function PatternPanel({ patterns, current }: { patterns: Pattern[]; current: Pattern }) {
  const router = useRouter();
  const [name, setName] = useState(current.name);
  const [copyName, setCopyName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  const save = (isActive: boolean) =>
    run(async () => {
      await postStructure({ action: "savePattern", code: current.code, name, isActive });
    });

  const copy = () =>
    run(async () => {
      const { code } = await postStructure({ action: "copyPattern", name: copyName, from: current.code });
      setCopyName("");
      router.push(`/admin/internal-tests/structure?pattern=${code}`);
    });

  return (
    <section className="card p-5 space-y-4">
      <h2 className="font-display text-lg font-semibold text-ink">Pattern</h2>
      <div className="flex flex-wrap gap-2">
        {patterns.map((p) => (
          <Link
            key={p.code}
            href={`/admin/internal-tests/structure?pattern=${p.code}`}
            aria-current={p.code === current.code ? "true" : undefined}
            className={`chip chip-lg ${p.code === current.code ? "bg-brand text-white" : "bg-ground text-ink-soft hover:text-brand"}`}
          >
            {p.name}
            {!p.isActive && " (off)"}
          </Link>
        ))}
      </div>

      <div>
        <label htmlFor="pattern-name" className="label">Name</label>
        <div className="flex flex-wrap gap-2">
          <input id="pattern-name" value={name} maxLength={MAX_NAME} onChange={(e) => setName(e.target.value)} className="field min-w-0 flex-1" />
          <button type="button" disabled={busy || !name.trim() || name === current.name} onClick={() => save(current.isActive)} className="btn-quiet px-3 py-2 text-sm">
            Rename
          </button>
          <button type="button" disabled={busy || !name.trim()} onClick={() => save(!current.isActive)} className="btn-quiet px-3 py-2 text-sm">
            {current.isActive ? "Switch off" : "Switch on"}
          </button>
        </div>
      </div>

      <div>
        <label htmlFor="pattern-copy" className="label">Copy {current.name} to a new pattern</label>
        <div className="flex flex-wrap gap-2">
          <input id="pattern-copy" value={copyName} maxLength={MAX_NAME} placeholder="e.g. Kent" onChange={(e) => setCopyName(e.target.value)} className="field min-w-0 flex-1" />
          <button type="button" disabled={busy || !copyName.trim()} onClick={copy} className="btn-primary px-3 py-2 text-sm">
            Copy
          </button>
        </div>
      </div>
      {error && <p className="text-sm text-poor" role="alert">{error}</p>}
    </section>
  );
}
