import { NextRequest, NextResponse } from "next/server";
import { createAccount, listAccounts } from "@/lib/admin-password";

/**
 * Admin-only: Product Director accounts.
 *
 * GET lists them; POST creates one (name, login ID, password). Passwords are
 * reset at /api/admin/director-password. Only ever creates PRODUCT_DIRECTOR
 * accounts.
 */
export async function GET() {
  const directors = await listAccounts("PRODUCT_DIRECTOR").catch(() => null);
  if (!directors) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json(directors, { status: 200 });
}

export async function POST(request: NextRequest) {
  return createAccount(request, "PRODUCT_DIRECTOR");
}
