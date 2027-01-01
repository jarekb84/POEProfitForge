// Our own line icons.
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;

const base = (props: P): P => ({
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
  ...props,
});

export const IconAnvil = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 8h12l4-3h2v4l-4 2H9l-1 3H5v4h12v2H3v-2h2v-4H3z" />
  </svg>
);

export const IconChest = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 10a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v9H3z" />
    <path d="M3 12h18M12 12v3" />
  </svg>
);

export const IconChart = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 20V4M4 20h16" />
    <path d="M8 16v-5M12 16V8M16 16v-3M20 16V6" />
  </svg>
);

/** Two arrows passing: trading one currency for another. */
export const IconExchange = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 8h14M14 4l4 4-4 4" />
    <path d="M20 16H6M10 12l-4 4 4 4" />
  </svg>
);

export const IconGear = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </svg>
);

export const IconChevron = (p: P) => (
  <svg {...base(p)}>
    <path d="M9 6l6 6-6 6" />
  </svg>
);

export const IconPlus = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const IconX = (p: P) => (
  <svg {...base(p)}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export const IconTrash = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </svg>
);

export const IconExternal = (p: P) => (
  <svg {...base(p)}>
    <path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />
  </svg>
);

export const IconRefresh = (p: P) => (
  <svg {...base(p)}>
    <path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" />
  </svg>
);

export const IconCheck = (p: P) => (
  <svg {...base(p)}>
    <path d="M5 12l5 5L20 7" />
  </svg>
);

export const IconSearch = (p: P) => (
  <svg {...base(p)}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-4-4" />
  </svg>
);

export const IconCopy = (p: P) => (
  <svg {...base(p)}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V5a2 2 0 0 1 2-2h10" />
  </svg>
);

export const IconLink = (p: P) => (
  <svg {...base(p)}>
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
    <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  </svg>
);

export const IconEdit = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 20h4l10-10-4-4L4 16zM14 6l4 4" />
  </svg>
);

/** A page with lines: notes. */
export const IconNote = (p: P) => (
  <svg {...base(p)}>
    <path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h5" />
  </svg>
);

/** Three stacked slabs: batches, the runs of a craft. */
export const IconStack = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 3l9 4.5-9 4.5-9-4.5zM3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5" />
  </svg>
);

export const IconDownload = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 4v12M6 10l6 6 6-6M4 20h16" />
  </svg>
);

/** A price tag with a check: sold. */
export const IconSold = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 4.5A1.5 1.5 0 0 1 4.5 3h7.3L21 12.2 12.2 21 3 11.8z" />
    <path d="M7.3 7.3h.01M9 12.6l2.4 2.4 4-4.4" />
  </svg>
);

export const IconUpload = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 16V4M6 10l6-6 6 6M4 20h16" />
  </svg>
);

export const IconArrowRight = (p: P) => (
  <svg {...base(p)}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

/** The anvil, filling a 40×40 box; public/favicon.svg draws the same path for the browser tab. */
const ANVIL =
  "M2.5 8C9 7.3 12 6.5 15 6.5H37.5V14.5H31.5L28 22.5H31.5L36 29.5V33.5H12.5V29.5L17 22.5H20.5L18 14.5H15C10 14.5 5.5 12 2.5 8Z";

/** The app mark for the nav rail: the anvil in a ring. */
export const LogoMark = (p: P) => (
  <svg viewBox="0 0 40 40" fill="none" {...p} aria-hidden>
    <circle cx="20" cy="20" r="18" stroke="currentColor" strokeWidth="1.2" opacity="0.5" />
    <circle cx="20" cy="20" r="15" stroke="currentColor" strokeWidth="0.8" opacity="0.35" />
    <path
      d={ANVIL}
      fill="currentColor"
      transform="translate(20 20) scale(0.6) translate(-20 -20)"
    />
  </svg>
);

export const IconGrip = (p: P) => (
  <svg {...base({ strokeWidth: 2.6, ...p })}>
    <path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" />
  </svg>
);

/** A lightning bolt: it went fast (a quick sale). */
export const IconBolt = (p: P) => (
  <svg {...base(p)}>
    <path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" />
  </svg>
);

/** An hourglass: it took long, or is taking long (a slow sale). */
export const IconHourglass = (p: P) => (
  <svg {...base(p)}>
    <path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9" />
  </svg>
);
