import { isReviewer, type Session } from "@/lib/auth";

/** Set to true to open the Mock Test menu to every Grammar School student again. */
const MOCK_MENU_OPEN_TO_ALL = false;

/**
 * Whether the Mock Test menu works for this login. For now only Reviewers
 * (and admins looking at student pages) can use it; other students see it
 * greyed out.
 */
export async function mockMenuOpen(session: Session | null): Promise<boolean> {
  if (!session) return false;
  return MOCK_MENU_OPEN_TO_ALL || session.userType !== "STUDENT" || (await isReviewer(session));
}
