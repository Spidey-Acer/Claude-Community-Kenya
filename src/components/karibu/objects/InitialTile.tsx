/** InitialTile: the first letter of a work's name, for work with no picture. */
import styles from "./Objects.module.css";

export function InitialTile({ name, tone, small }: { name: string; tone?: "dark"; small?: boolean }) {
  return <span aria-hidden="true" className={styles.initial} data-tone={tone} data-small={small || undefined}>{[...name.trim()][0]?.toUpperCase()}</span>;
}
