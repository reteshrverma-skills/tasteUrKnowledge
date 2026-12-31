/** Sends one change to the structure API; throws with the message to show. */
export async function postStructure(body: Record<string, unknown>): Promise<{ version?: string; code?: string }> {
  const res = await fetch("/api/admin/internal-tests/structure", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not save the change");
  return data;
}

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Could not save the change");
