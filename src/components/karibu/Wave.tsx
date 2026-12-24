import { useId } from "react";
import { wavePath } from "@/lib/home/wave";

/** Paint the next surface over a photo, or turn it upside down at the top. */
export function WaveEdge({ className = "", phase = 0.05 }: { className?: string; phase?: number }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 12" preserveAspectRatio="none"
      className={`pointer-events-none absolute inset-x-0 -bottom-px h-8 w-full lg:h-14 ${className}`}>
      <path d={wavePath(100, 4, phase, 6) + "V12H0Z"} fill="currentColor" />
    </svg>
  );
}

export function WaveLines({ className = "" }: { className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden="true" viewBox="0 0 400 160" preserveAspectRatio="none"
      className={`pointer-events-none absolute inset-0 size-full ${className}`}>
      <defs><path id={id} d={wavePath(400, 38, 0.04, 0)} /></defs>
      <g stroke="currentColor" fill="none" strokeWidth="0.65">
        {Array.from({ length: 20 }, (_, i) => <use key={i} href={"#" + id} y={i * 10 + 7} />)}
      </g>
    </svg>
  );
}
