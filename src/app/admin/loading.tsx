import { Skeleton, SkeletonPage } from "@/components/ui/Skeleton";

export default function AdminFallbackLoading() {
  return (
    <SkeletonPage label="Loading admin page">
      <Skeleton className="mb-6 h-7 w-48 rounded" />
      <div className="rounded-lg border border-border-default p-6">
        {["w-full", "w-4/5", "w-3/5"].map((w, i) => (
          <Skeleton
            key={w}
            className={`h-4 rounded ${w} ${i < 2 ? "mb-4" : ""}`}
            delay={i * 0.1}
          />
        ))}
      </div>
    </SkeletonPage>
  );
}
