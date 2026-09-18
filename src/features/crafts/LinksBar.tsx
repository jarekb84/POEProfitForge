import { useState } from "react";
import type { LinkKind, RefLink } from "@/domain/entities";
import { IconExternal, IconLink, IconPlus, IconX } from "@/ui/icons";
import { makeLink } from "./craft.repo";

const KIND_LABEL: Record<LinkKind, string> = { base: "Base search", research: "Research" };

/**
 * Reference links of one `kind` out of a mixed list. Used on crafts and
 * variants alike — one implementation. `onChange` receives the full list with
 * the other kinds untouched. Adding is inline: paste URL, optional label, Enter.
 */
export function LinksBar({
  links,
  onChange,
  kind,
  label = KIND_LABEL[kind],
  compact,
}: {
  links: RefLink[];
  onChange: (links: RefLink[]) => void;
  kind: LinkKind;
  /** Heading shown before the links; pass "" to hide it. */
  label?: string;
  compact?: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const shown = links.filter((l) => l.kind === kind);

  const add = () => {
    const u = url.trim();
    if (!u) return;
    onChange([...links, makeLink(kind, text.trim(), /^https?:\/\//.test(u) ? u : `https://${u}`)]);
    setUrl("");
    setText("");
    setAdding(false);
  };

  return (
    <div className="row row--wrap" style={{ gap: 6 }}>
      {label && <span className="label">{label}</span>}
      {shown.map((l) => (
        <LinkPill
          key={l.id}
          link={l}
          onRemove={() => onChange(links.filter((x) => x.id !== l.id))}
        />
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
            value={text}
            onChange={(e) => setText(e.target.value)}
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
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => setAdding(true)}
          title={`Add a ${KIND_LABEL[kind].toLowerCase()} link`}
        >
          {compact ? <IconLink /> : <IconPlus />} {compact ? "" : "Link"}
        </button>
      )}
    </div>
  );
}

function LinkPill({ link, onRemove }: { link: RefLink; onRemove: () => void }) {
  return (
    <span className="pill" style={{ paddingRight: 4 }}>
      <a
        href={link.url}
        target="_blank"
        rel="noreferrer"
        title={link.url}
        className="row"
        style={{ gap: 4 }}
      >
        <IconExternal /> {link.label}
      </a>
      <button
        type="button"
        className="btn btn--ghost btn--icon"
        style={{ width: 18, height: 18 }}
        title="Remove link"
        onClick={onRemove}
      >
        <IconX />
      </button>
    </span>
  );
}

/**
 * Read-only base-search buttons for where bases are actually bought: the
 * variant's own links when it has any, else the craft's.
 */
export function BaseLinkButtons({
  variantLinks,
  craftLinks,
}: {
  variantLinks: RefLink[];
  craftLinks: RefLink[];
}) {
  const own = variantLinks.filter((l) => l.kind === "base");
  const list = own.length > 0 ? own : craftLinks.filter((l) => l.kind === "base");
  if (list.length === 0) return null;
  return (
    <span className="row row--wrap" style={{ gap: 6 }}>
      {list.map((l) => (
        <a
          key={l.id}
          className="btn btn--sm"
          href={l.url}
          target="_blank"
          rel="noreferrer"
          title={`${own.length > 0 ? "Variant" : "Craft"} base search — ${l.url}`}
        >
          <IconExternal /> {l.label}
        </a>
      ))}
    </span>
  );
}
