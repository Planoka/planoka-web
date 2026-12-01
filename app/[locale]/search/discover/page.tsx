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
    <div className="relative h-[calc(100vh-64px)] w-full bg-black md:h-screen">
      {/* Category filters overlay */}
      <div className="absolute top-16 right-0 left-0 z-40 md:top-4">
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
