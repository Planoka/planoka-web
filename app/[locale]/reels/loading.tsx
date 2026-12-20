import { Loader2 } from "lucide-react";

export default function ReelsLoading() {
  return (
    <div className="flex h-[calc(100dvh-var(--layout-bottom-bar-height)-env(safe-area-inset-bottom))] w-full items-center justify-center bg-black md:h-dvh">
      <Loader2 className="h-8 w-8 animate-spin text-[var(--color-primary)]" />
    </div>
  );
}
