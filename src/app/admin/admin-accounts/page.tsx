import { redirect } from "next/navigation";

/** Merged into /admin/accounts; kept so old links still land there. */
export default function MovedPage() {
  redirect("/admin/accounts");
}
