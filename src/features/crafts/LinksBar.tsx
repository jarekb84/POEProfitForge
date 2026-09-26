import { type KeyboardEvent, useState } from "react";
import type { LinkKind, RefLink } from "@/domain/entities";
import { IconEdit, IconExternal, IconLink, IconPlus, IconX } from "@/ui/icons";
import { editLink, makeLink } from "./craft.repo";

const KIND_LABEL: Record<LinkKind, string> = { base: "Base search", research: "Research" };

const withScheme = (u: string) => (/^https?:\/\//.test(u) ? u : `https://${u}`);

/**
 * Reference links of one `kind` out of a mixed list. Used on crafts and
 * variants alike — one implementation. `onChange` receives the full list with
 * the other kinds untouched. Adding is inline: paste URL, optional label, Enter.
 * Editing is the same form in place of the pill, opened by its hover pencil.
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
  const [editing, setEditing] = useState<string | null>(null);
  const shown = links.filter((l) => l.kind === kind);

  return (
    <div className="row row--wrap" style={{ gap: 6 }}>
      {label && <span className="label">{label}</span>}
      {shown.map((l) =>
        editing === l.id ? (
          <LinkForm
            key={l.id}
            initial={l}
            submitLabel="Save"
            onSubmit={(text, url) => {
              onChange(links.map((x) => (x.id === l.id ? editLink(x, text, withScheme(url)) : x)));
              setEditing(null);
            }}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <LinkPill
            key={l.id}
            link={l}
            onEdit={() => {
              setAdding(false);
              setEditing(l.id);
            }}
            onRemove={() => onChange(links.filter((x) => x.id !== l.id))}
          />
        ),
      )}
      {adding ? (
        <LinkForm
          submitLabel="Add"
          onSubmit={(text, url) => {
            onChange([...links, makeLink(kind, text, withScheme(url))]);
            setAdding(false);
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => {
            setEditing(null);
            setAdding(true);
          }}
          title={`Add a ${KIND_LABEL[kind].toLowerCase()} link`}
        >
          {compact ? <IconLink /> : <IconPlus />} {compact ? "" : "Link"}
        </button>
      )}
    </div>
  );
}

/** URL + optional label, Enter submits, Escape cancels. Adding and editing share it. */
function LinkForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: RefLink;
  submitLabel: string;
  onSubmit: (label: string, url: string) => void;
  onCancel: () => void;
}) {
  const [url, setUrl] = useState(initial?.url ?? "");
  const [text, setText] = useState(initial?.label ?? "");
  const submit = () => {
    const u = url.trim();
    if (u) onSubmit(text.trim(), u);
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === "Enter") submit();
    if (e.key === "Escape") onCancel();
  };

  return (
    <span className="row" style={{ gap: 4 }}>
      <input
        className="input input--sm"
        placeholder="https://…"
        value={url}
        // biome-ignore lint/a11y/noAutofocus: opened by an explicit click
        autoFocus
        onChange={(e) => setUrl(e.target.value)}
        onKeyDown={keys}
        style={{ width: 240 }}
      />
      <input
        className="input input--sm"
        placeholder="label (optional)"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={keys}
        style={{ width: 150 }}
      />
      <button type="button" className="btn btn--sm btn--primary" onClick={submit}>
        {submitLabel}
      </button>
      {initial && (
        <button type="button" className="btn btn--sm btn--ghost" onClick={onCancel}>
          Cancel
        </button>
      )}
    </span>
  );
}

function LinkPill({
  link,
  onEdit,
  onRemove,
}: {
  link: RefLink;
  onEdit: () => void;
  onRemove: () => void;
}) {
  return (
    <span className="pill link-pill" style={{ paddingRight: 4 }}>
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
        className="btn btn--ghost btn--icon link-pill__edit"
        style={{ width: 18, height: 18 }}
        title="Edit link"
        onClick={onEdit}
      >
        <IconEdit width={12} height={12} />
      </button>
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
