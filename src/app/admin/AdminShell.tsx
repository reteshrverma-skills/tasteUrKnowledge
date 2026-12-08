/**
 * The frame of every admin page, laid out like the parent and Grammar School
 * student screens: the profile banner across the top, the page full width
 * below. Rendered by the admin layout, so the banner stays mounted while the
 * page under it changes - only its figures refresh (see AdminSideColumn).
 */
export function AdminShell({ card, children }: { card: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-ground">
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 space-y-5">
        {card}
        <section className="space-y-4 min-w-0">{children}</section>
      </main>
    </div>
  );
}
