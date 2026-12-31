import { ConfigTabs } from "@/app/admin/ConfigTabs";

/** Keeps the Config Test/Practice tabs above these pages. */
export default function MockTestsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ConfigTabs />
      {children}
    </>
  );
}
