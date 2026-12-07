"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { DiscoverFeed } from "@/components/explore/DiscoverFeed";
import { CategoryFilter } from "@/components/explore/CategoryFilter";
import { usePlans } from "@/hooks/usePlans";

export default function DiscoverPage() {
  const router = useRouter();
  const { data: plans = [] } = usePlans();
  const [selectedCategory, setSelectedCategory] = useState("all");

  const filteredPlans = useMemo(() => {
    const withMedia = plans.filter((p) => p.image_url || p.video_url);
    if (selectedCategory === "all") return withMedia;
    return withMedia.filter((p) => p.categorie_id === selectedCategory);
  }, [plans, selectedCategory]);

  return (
    <div className="relative h-dvh w-full bg-black">
      {/* Category filters overlay */}
      <div className="absolute top-[calc(env(safe-area-inset-top)+4rem)] right-0 left-0 z-40 md:top-4 md:px-16">
        <CategoryFilter
          selected={selectedCategory}
          onSelect={setSelectedCategory}
          variant="glass"
        />
      </div>

      <DiscoverFeed plans={filteredPlans} onBack={() => router.back()} />
    </div>
  );
}
