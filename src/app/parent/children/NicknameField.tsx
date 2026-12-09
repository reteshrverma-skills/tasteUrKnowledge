"use client";

import { useEffect, useState } from "react";
import { NICKNAME_HINT, NICKNAME_MAX } from "@/lib/nickname-rules";

/**
 * The optional nickname box on the add / edit child forms. As the parent
 * types, it asks the server whether the name is free (no one else may have
 * it, ignoring case) and says so under the box. The save is checked again.
 */
export function NicknameField({
  value,
  onChange,
  childId,
  original = "",
  inputClass,
}: {
  value: string;
  onChange: (value: string) => void;
  /** When editing: that child's own nickname is not a clash. */
  childId?: number;
  /** The saved nickname, which needs no check. */
  original?: string;
  inputClass: string;
}) {
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const trimmed = value.trim();
  const unchanged = trimmed.toLowerCase() === original.trim().toLowerCase();

  useEffect(() => {
    if (!trimmed || unchanged) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const q = new URLSearchParams({ name: trimmed });
      if (childId !== undefined) q.set("child", String(childId));
      fetch(`/api/parent/children/nickname?${q}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => data && setStatus(data))
        .catch(() => {});
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, unchanged, childId]);

  const shown = !trimmed || unchanged ? null : status;

  return (
    <div>
      <label htmlFor="nickName" className="block text-sm font-semibold text-ink-soft mb-1">
        Nickname <span className="font-normal text-ink-faint">(optional)</span>
      </label>
      <input
        id="nickName"
        type="text"
        name="nickName"
        value={value}
        maxLength={NICKNAME_MAX}
        onChange={(e) => {
          setStatus(null);
          // No spaces in a nickname: they are dropped as they are typed.
          onChange(e.target.value.replace(/\s/g, ""));
        }}
        aria-describedby="nickName-note"
        className={inputClass}
      />
      <p
        id="nickName-note"
        aria-live="polite"
        className={`text-xs mt-1 ${shown ? (shown.ok ? "text-good font-medium" : "text-poor font-medium") : "text-ink-faint"}`}
      >
        {shown?.message ||
          `Shown to your child instead of their first name. Must be unique. ${NICKNAME_HINT}`}
      </p>
    </div>
  );
}
