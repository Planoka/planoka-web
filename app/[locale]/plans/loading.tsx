export default function PlansLoading() {
  return (
    <div className="mx-auto min-h-screen max-w-2xl px-4 pt-4 pb-10 sm:pt-6">
      <div className="mb-4 flex gap-3 overflow-hidden">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-16 w-16 shrink-0 animate-pulse rounded-full bg-[var(--color-bg-surface)]" />
        ))}
      </div>
      <div className="space-y-5">
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-[var(--radius-card)] bg-[var(--color-bg-card)] shadow-[var(--shadow-card)]">
            <div className="flex items-center gap-3 px-4 py-3.5">
              <div className="h-10 w-10 animate-pulse rounded-full bg-[var(--color-bg-surface)]" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-32 animate-pulse rounded bg-[var(--color-bg-surface)]" />
                <div className="h-2.5 w-24 animate-pulse rounded bg-[var(--color-bg-surface)]" />
              </div>
            </div>
            <div className="aspect-[4/5] max-h-[540px] w-full animate-pulse bg-[var(--color-bg-surface)]" />
          </div>
        ))}
      </div>
    </div>
  );
}
