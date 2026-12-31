import { SiteImage } from "@/components/karibu/kit/SiteImage";
import styles from "./GlobeMark.module.css";

/**
 * The community globe, with Nairobi in gold. Drawn after the globe in the
 * Claude Community ambassador kit. `turn` plays one turn over the still
 * picture, once per value: the header passes the page's path.
 */
export function GlobeMark({ size = 36, turn, priority = false }: { size?: number; turn?: string; priority?: boolean }) {
  return (
    <span className={styles.mark} style={{ width: size, height: size }} aria-hidden="true">
      <SiteImage fallback={false} src="/images/cck-globe.webp" alt="" width={size} height={size} priority={priority} className="h-full w-full" />
      {turn !== undefined && <span key={turn} className={styles.turn} />}
    </span>
  );
}
