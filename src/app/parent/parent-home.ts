import { cache } from "react";
import type { Session } from "@/lib/auth";
import { displayName } from "@/lib/english";
import { listChildren, parentProfile } from "@/lib/parent";
import { formatDuration, timeSpentBySubject } from "@/lib/progress";
import type { ProfileCardData } from "@/app/dashboard/grammar-home";

/** Each read once per request, however many parts of the page ask. */
export const childrenOf = cache(listChildren);
export const profileOf = cache(parentProfile);
export const timesFor = cache(timeSpentBySubject);

/**
 * The parent's profile banner, the same on every parent page: their name,
 * and across the tiles their children and how much practice they have done.
 * Rendered by the parent layout, so moving between menus does not reload it.
 */
export const loadParentCard = cache(async (session: Session): Promise<ProfileCardData> => {
  const [profile, kids] = await Promise.all([profileOf(session.userId), childrenOf(session.userId)]);
  const times = (await Promise.all(kids.map((k) => timesFor(k.studentId)))).flat();
  const sum = (key: "todaySeconds" | "weekSeconds" | "allTimeSeconds") =>
    times.reduce((n, t) => n + t[key], 0);

  return {
    name: profile ? displayName(profile) : "Parent",
    subtitle: "Parent account",
    userId: profile?.profileName ?? session.profileName,
    stats: [
      { label: "Children", value: String(kids.length) },
      { label: "Practice today", value: formatDuration(sum("todaySeconds")) },
      { label: "Practice this week", value: formatDuration(sum("weekSeconds")) },
      { label: "Practice all time", value: formatDuration(sum("allTimeSeconds")) },
    ],
  };
});
