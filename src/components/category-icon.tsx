type IconDef = { paths: string[] };

const ICONS: Record<string, IconDef> = {
  sunrise: {
    paths: [
      "M12 2v4",
      "m4.93 10.93 2.83-2.83",
      "M2 18h2",
      "M20 18h2",
      "m19.07 10.07-2.83-2.83",
      "M22 22H2",
      "m8 6 4-4 4 4",
      "M16 18a4 4 0 0 0-8 0",
    ],
  },
  "book-open": {
    paths: [
      "M12 7v14",
      "M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z",
    ],
  },
  "heart-pulse": {
    paths: [
      "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z",
      "M3.22 12H9.5l.7-1 2.1 4.5 2.1-7 1.1 3.5h5.29",
    ],
  },
  "message-circle-heart": {
    paths: [
      "M7.9 20A9 9 0 1 0 4 16.1L2 22Z",
      "M15.8 9.2a2.5 2.5 0 0 0-3.5 0l-.3.4-.35-.3a2.42 2.42 0 1 0-3.2 3.6l3.6 3.5 3.6-3.5c1.2-1.2 1.1-2.7.15-3.7Z",
    ],
  },
  "house-heart": {
    paths: [
      "M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8",
      "M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
      "m9 15 1.5-1.5a1.5 1.5 0 0 0-2.12-2.12L8 11.76l-.38-.38a1.5 1.5 0 1 0-2.12 2.12z",
    ],
  },
  newspaper: {
    paths: [
      "M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2",
      "M18 14h-8",
      "M15 18h-5",
      "M10 6h8v4h-8V6Z",
    ],
  },
  "scroll-text": {
    paths: [
      "M15 12h-5",
      "M15 8h-5",
      "M19 17V5a2 2 0 0 0-2-2H4",
      "M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2",
    ],
  },
};

export function CategoryIcon({
  icon,
  className = "h-3.5 w-3.5",
}: {
  icon?: string | null;
  className?: string;
}) {
  if (!icon) return null;
  const def = ICONS[icon];
  if (!def) return null;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {def.paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
