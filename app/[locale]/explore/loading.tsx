import { Loader2 } from "lucide-react";

export default function ExploreLoading() {
  return (
    <div className="flex h-[calc(100dvh-140px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full items-center justify-center bg-[var(--color-bg-page)] md:h-[calc(100dvh-64px)]">
      <Loader2 className="h-8 w-8 animate-spin text-[var(--color-primary)]" />
    </div>
  );
}
