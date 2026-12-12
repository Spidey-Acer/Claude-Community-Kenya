/** 16px line icons for the member app shell. Our own simple strokes, drawn on a 16 unit grid. */
const paths = {
  home: "M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z",
  events: "M5 1.8v2.4M11 1.8v2.4M2.5 6.3h11M3 3.5h10a.5.5 0 0 1 .5.5v9a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5z",
  lab: "M6 1.8h4M6.5 1.8v4.4L2.8 12.6a.8.8 0 0 0 .7 1.2h9a.8.8 0 0 0 .7-1.2L9.5 6.2V1.8M4.6 9.6h6.8",
  builds: "M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5M9 2.8 7 13.2",
  certificates: "M8 1.8l1.6 1.1 1.9-.1.6 1.8 1.6 1.1-.6 1.8.6 1.8-1.6 1.1-.6 1.8-1.9-.1L8 13.2l-1.6-1.1-1.9.1-.6-1.8-1.6-1.1.6-1.8-.6-1.8 1.6-1.1.6-1.8 1.9.1zM6 7.6l1.4 1.4L10.2 6.2",
  profile: "M8 8a2.8 2.8 0 1 0 0-5.6A2.8 2.8 0 0 0 8 8zM2.8 13.6c.6-2.4 2.7-3.8 5.2-3.8s4.6 1.4 5.2 3.8",
  settings: "M8 10.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4zM8 1.5v1.8M8 12.7v1.8M14.5 8h-1.8M3.3 8H1.5M12.6 3.4l-1.3 1.3M4.7 11.3l-1.3 1.3M12.6 12.6l-1.3-1.3M4.7 4.7 3.4 3.4",
  search: "M7.2 12.2a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM14 14l-3.2-3.2",
  sidebar: "M2.5 3h11v10h-11zM6 3v10",
  menu: "M2.5 4.5h11M2.5 8h11M2.5 11.5h11",
  close: "M3.5 3.5l9 9M12.5 3.5l-9 9",
  arrow: "M3 8h10M9 4l4 4-4 4",
  external: "M6.5 3H3v10h10V9.5M9 3h4v4M13 3 7 9",
  back: "M13 8H3M7 4 3 8l4 4",
  discord: "M5.6 4.2c1.6-.6 3.2-.6 4.8 0l1.6.3 1.4 6.3-2.6 1.6-.9-1.4M5.6 4.2 4 4.5 2.6 10.8l2.6 1.6.9-1.4M5 10.2c2 1 4 1 6 0M6.2 8h.01M9.8 8h.01",
  upload: "M8 11V3M4.8 6.2 8 3l3.2 3.2M3 13h10",
  dot: "M8 8h.01",
  signout: "M6 2.5H3v11h3M10.5 5 13.5 8l-3 3M13.5 8H6",
  mail: "M2.5 4h11v8h-11zM2.5 4.5 8 9l5.5-4.5",
  admin: "M8 1.8 13 3.8v3.7c0 3-2.1 5.4-5 6.7-2.9-1.3-5-3.7-5-6.7V3.8z",
} as const;

export type DashIconName = keyof typeof paths;

export function DashIcon({ name, className = "size-4" }: { name: DashIconName; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={paths[name]} />
    </svg>
  );
}
