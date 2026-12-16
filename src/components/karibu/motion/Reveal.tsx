"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { register, unregister } from "./observer";

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Optional stagger index (0-based). CSS caps the delay at 6 steps. */
  index?: number;
}

/**
 * Visible by default. Only offscreen sections receive the pending class
 * once the observer starts. Reduced motion keeps every section visible.
 */
export function Reveal({ children, className, index }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    register(el);
    return () => unregister(el);
  }, []);

  const style = index != null ? ({ "--i": index } as CSSProperties) : undefined;

  return (
    <div ref={ref} data-reveal="" className={className} style={style}>
      {children}
    </div>
  );
}
