/**
 * Nickname rules, shared by the server and the parent's forms in the browser
 * (kept apart from nickname.ts, which loads the database).
 */

export const NICKNAME_MIN = 3;
export const NICKNAME_MAX = 20;
export const NICKNAME_HINT = `${NICKNAME_MIN}-${NICKNAME_MAX} characters: letters, numbers, dot, dash or underscore - no spaces.`;

/**
 * The nickname as stored: trimmed. "" means none. null when it breaks the
 * rules (including any space inside it).
 */
export function normaliseNickname(value: unknown): string | null {
  if (value === null || value === undefined) return "";
  if (typeof value !== "string") return null;
  const name = value.trim();
  if (name === "") return "";
  if (name.length < NICKNAME_MIN || name.length > NICKNAME_MAX) return null;
  // Starts with a letter or number; then letters, numbers, . - _ (no spaces).
  if (!/^[\p{L}\p{N}][\p{L}\p{N}._-]*$/u.test(name)) return null;
  return name;
}

/** A student's full name (first, middle, last); falls back to the call name. */
export function studentFullName(profile: {
  fName?: string | null;
  mName?: string | null;
  lName?: string | null;
  nickName?: string | null;
  profileName?: string | null;
}): string {
  const full = [profile.fName, profile.mName, profile.lName]
    .map((p) => p?.trim())
    .filter(Boolean)
    .join(" ");
  return full || studentCallName(profile);
}

/** The @handle on a student's profile card: nickname, else the username. */
export function studentHandle(profile: { nickName?: string | null; profileName?: string | null }): string {
  return profile.nickName?.trim() || profile.profileName?.trim() || "";
}

/** The name a student's own screens greet them by: nickname, else first name. */
export function studentCallName(profile: {
  nickName?: string | null;
  fName?: string | null;
  profileName?: string | null;
}): string {
  return profile.nickName?.trim() || profile.fName?.trim() || profile.profileName?.trim() || "Student";
}
