import { Skeleton, SkeletonPage } from "@/components/ui/Skeleton"

/** Route skeleton for /admin, inside the shell. */
export default function AdminLoading() {
  return (
    <SkeletonPage label="Loading" className="adm-content">
      <Skeleton className="h-8 w-48 rounded" />
      <div className="adm-stats">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded" delay={i * 0.15} />
        ))}
      </div>
      <div className="adm-panel adm-panel-body grid gap-4">
        {["w-full", "w-5/6", "w-2/3", "w-11/12", "w-3/5"].map((width, i) => (
          <Skeleton key={width} className={`h-5 rounded ${width}`} delay={i * 0.1} />
        ))}
      </div>
    </SkeletonPage>
  )
}
