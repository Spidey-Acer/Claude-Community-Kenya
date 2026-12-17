/**
 * A repeat of cut-paper arches, paths and suns in the kit colours. Seed it
 * with the record slug so filtering a list doesn't reshuffle its artwork.
 * These are decorations. The neighbouring heading names the actual record.
 */
const CUTS = [
  <path key="arch" d="M0 100V50a50 50 0 0 1 100 0v50H75V50a25 25 0 0 0-50 0v50Z" />,
  <path key="turn" d="M0 0a100 100 0 0 1 100 100H75A75 75 0 0 0 0 25Zm0 50a50 50 0 0 1 50 50H0Z" />,
  <circle key="sun" cx="50" cy="50" r="39" />,
  <path key="steps" d="M0 0h50L0 50Zm0 100L100 0v50l-50 50Z" />,
];

const INKS = ["fill-band-bg", "fill-panel-dark", "fill-clay-light", "fill-on-panel-dark"];

export function BrandPattern({ seed }: { seed: string }) {
  let hash = 0;
  for (const letter of seed) hash = (Math.imul(hash, 31) + letter.charCodeAt(0)) >>> 0;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 600 300"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 h-full w-full bg-panel-dark"
    >
      {Array.from({ length: 18 }, (_, i) => {
        const key = (hash >>> (i % 23)) ^ (i * 71);
        const ink = (key >>> 1) % INKS.length;
        return (
          <g key={i} transform={`translate(${(i % 6) * 100} ${Math.floor(i / 6) * 100}) rotate(${(key % 4) * 90} 50 50)`}>
            <rect width="101" height="101" className={INKS[ink]} />
            <g className={INKS[(ink + 1 + ((key >>> 3) % 3)) % INKS.length]}>
              {CUTS[(key >>> 5) % CUTS.length]}
            </g>
          </g>
        );
      })}
    </svg>
  );
}
