import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { createAccount } from "@/lib/admin-password";

/**
 * Admin-only: creates another admin account (name, login ID, password), in
 * the creating admin's own programme. Only ever creates ADMIN accounts.
 * Passwords are reset at /api/admin/admin-password.
 */
export async function POST(request: NextRequest) {
  const session = await getSession();
  return createAccount(request, "ADMIN", programmeOf(session));
}
