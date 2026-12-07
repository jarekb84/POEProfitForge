// The one anchor for a saved external link: opens it in the selected league (links.ts).
// Only http(s) is ever a link: a URL from an imported backup skipped the forms that add the scheme.
import type { CSSProperties, ReactNode } from "react";
import { useLeagueLink } from "./catalogue.repo";

export function LeagueLink({
  url,
  title,
  className,
  style,
  children,
}: {
  url: string;
  /** What the link is; the URL it opens follows on the hover title. */
  title?: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const opened = useLeagueLink()(url);
  const what = title ? `${title} — ` : "";
  const hover =
    opened === url
      ? `${what}${url}`
      : `${what}${opened}\nSaved for another league; opens in the one selected in Settings.`;
  const safe = /^https?:\/\//i.test(opened) ? opened : undefined;
  return (
    <a
      href={safe}
      target="_blank"
      rel="noreferrer"
      title={hover}
      className={className}
      style={style}
    >
      {children}
    </a>
  );
}
