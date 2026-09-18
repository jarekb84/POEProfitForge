import { useState } from "react";
import type { RefLink } from "@/domain/entities";
import { IconExternal, IconLink, IconPlus, IconX } from "@/ui/icons";
import { makeLink } from "./craft.repo";

/**
 * Reference links (trade searches, build pages, research). Used on crafts and
 * variants alike — one implementation. Adding is inline: paste URL, optional
 * label, Enter.
 */
export function LinksBar({
  links,
  onChange,
  compact,
}: {
  links: RefLink[];
  onChange: (links: RefLink[]) => void;
  compact?: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");

  const add = () => {
    const u = url.trim();
    if (!u) return;
    onChange([...links, makeLink(label.trim(), /^https?:\/\//.test(u) ? u : `https://${u}`)]);
    setUrl("");
    setLabel("");
    setAdding(false);
  };

  return (
    <div className="row row--wrap" style={{ gap: 6 }}>
      {links.map((l) => (
        <span key={l.id} className="pill" style={{ paddingRight: 4 }}>
          <a
            href={l.url}
            target="_blank"
            rel="noreferrer"
            title={l.url}
            className="row"
            style={{ gap: 4 }}
          >
            <IconExternal /> {l.label}
          </a>
          <button
            type="button"
            className="btn btn--ghost btn--icon"
            style={{ width: 18, height: 18 }}
            title="Remove link"
            onClick={() => onChange(links.filter((x) => x.id !== l.id))}
          >
            <IconX />
          </button>
        </span>
      ))}
      {adding ? (
        <span className="row" style={{ gap: 4 }}>
          <input
            className="input input--sm"
            placeholder="https://…"
            value={url}
            // biome-ignore lint/a11y/noAutofocus: opened by an explicit click
            autoFocus
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") add();
              if (e.key === "Escape") setAdding(false);
            }}
            style={{ width: 240 }}
          />
          <input
            className="input input--sm"
            placeholder="label (optional)"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") add();
              if (e.key === "Escape") setAdding(false);
            }}
            style={{ width: 150 }}
          />
          <button type="button" className="btn btn--sm btn--primary" onClick={add}>
            Add
          </button>
        </span>
      ) : (
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setAdding(true)}>
          {compact ? <IconLink /> : <IconPlus />} {compact ? "" : "Link"}
        </button>
      )}
    </div>
  );
}
