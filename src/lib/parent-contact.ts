import { displayName } from "@/lib/english";
import { loginEmail } from "@/lib/login-email";

/** Who to email about a student: their linked parent. */
export interface ParentContact {
  name: string;
  email: string;
  /** How an email to them opens: "Dear Neeta," or, with no first name, "Dear Parent,". */
  greeting: string;
}

/** What to select on a student's userProfile for parentContact below. */
export const PARENT_CONTACT_SELECT = {
  studentDetails: {
    select: {
      parent: {
        select: {
          fName: true,
          lName: true,
          profileName: true,
          email: true,
          isActive: true,
          personalDetails: { select: { emailAddress: true } },
        },
      },
    },
  },
} as const;

type WithParent = {
  studentDetails: {
    parent: {
      fName: string | null;
      lName: string | null;
      profileName: string;
      email: string | null;
      isActive: boolean;
      personalDetails: { emailAddress: string | null } | null;
    } | null;
  } | null;
};

/** The student's parent, or null when none is linked, active and has an email. */
export function parentContact(student: WithParent): ParentContact | null {
  const parent = student.studentDetails?.parent;
  if (!parent?.isActive) return null;
  // The contact email, as password resets use; else the one they sign in with.
  const email = loginEmail(parent.personalDetails?.emailAddress) ?? loginEmail(parent.email);
  const first = parent.fName?.trim();
  return email ? { name: displayName(parent), email, greeting: `Dear ${first || "Parent"},` } : null;
}
