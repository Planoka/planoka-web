export default function SearchLoading() {
  return (
    <div className="mx-auto min-h-[calc(100dvh-var(--layout-topbar-height))] w-full max-w-6xl px-3 pt-4 pb-24 sm:px-6 sm:pb-12">
      <div className="mx-auto mb-6 h-12 max-w-2xl animate-pulse rounded-full bg-[var(--color-bg-surface)]" />
      <div className="mb-4 h-6 w-32 animate-pulse rounded bg-[var(--color-bg-surface)]" />
      <div className="grid grid-flow-dense auto-rows-[130px] grid-cols-3 gap-1.5 sm:auto-rows-[175px] sm:gap-2.5 md:grid-cols-4 lg:auto-rows-[195px] lg:grid-cols-5">
        {Array.from({ length: 12 }, (_, index) => (
          <div
            key={index}
            className={`animate-pulse rounded-xl bg-[var(--color-bg-surface)] ${
              index === 0 ? "col-span-2 row-span-2" : index === 3 ? "row-span-2" : ""
            }`}
          />
        ))}
      </div>
    </div>
  );
}
