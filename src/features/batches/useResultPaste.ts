// A result pasted while crafting: which base it belongs to, and what to do when none fits or several do.
import { useCallback, useEffect, useState } from "react";
import type { Item } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import { itemActive } from "@/domain/item";
import { looksLikeItemText, parseItemText } from "@/domain/item-text/parse";
import type { ParsedItem } from "@/domain/item-text/types";
import { gradeItem } from "@/features/grading/grade";
import { rulesFor } from "@/features/grading/rules";
import { useGradingWeights } from "@/features/grading/weights.repo";
import { captureResult } from "@/features/items/item.repo";
import {
  indistinguishableBases,
  isEarlierCapture,
  matchResultToItems,
} from "@/features/items/match";
import { knowledge } from "@/knowledge";
import { useKnowledge } from "@/knowledge/ready";
import { usePageItemPaste } from "@/ui/paste";
import { useToast } from "@/ui/toast";

/** A paste that matched no base waits here so it can be added as one instead. */
export interface UnmatchedPaste {
  parsed: ParsedItem;
  why: string;
}

/**
 * Pasting a crafted result onto its item. A paste lands on the row whose
 * "Paste result" was clicked, else the armed row, else whichever item it is
 * most plausibly a later state of (`matchResultToItems`). One that matches nothing is held as `unmatched` — a batch that buys rares
 * over time keeps taking bases while it crafts.
 *
 * "Add another item" (`addAnother`) says the next paste is a purchase, not a
 * result: a base of the same type as one in the batch would otherwise be
 * taken for that base's result.
 */
export function useResultPaste({
  items,
  craft,
  variant,
  readOnly,
  onCaptured,
  onNewBase,
}: {
  items: Item[];
  craft: Craft;
  /** The batch's variant: which wish list grades its results. */
  variant: Variant;
  /** Closed batch: page-wide paste is off. */
  readOnly: boolean;
  /** The item that just received a result — show it. */
  onCaptured: (itemId: string) => void;
  /** Record a paste as a base bought for this batch. */
  onNewBase: (parsed: ParsedItem) => Promise<void>;
}) {
  const toast = useToast();
  const ready = useKnowledge();
  const weights = useGradingWeights();
  const [armedId, setArmedId] = useState<string>();
  const [unmatched, setUnmatched] = useState<UnmatchedPaste>();
  const [armedNew, setArmedNew] = useState(false);

  const parse = useCallback(
    (text: string): ParsedItem =>
      parseItemText(text, {
        resolveMagicBase: ready ? (n, c) => knowledge.resolveMagicBase(n, c) : undefined,
      }),
    [ready],
  );

  // `forced` is the row whose button was clicked; otherwise the armed row, otherwise matching.
  const onPaste = useCallback(
    async (text: string, forced?: Item) => {
      const parsed = parse(text);
      if (!forced && armedNew) {
        setArmedNew(false);
        await onNewBase(parsed);
        return;
      }
      let target: Item | undefined = forced;
      if (!target && armedId) target = items.find((i) => i.id === armedId);
      if (!target) {
        // Crafted items too: a rare pasted again after more orbs is the same item's next state.
        const candidates = matchResultToItems(parsed, items.filter(itemActive));
        if (candidates.length === 1) target = candidates[0];
        else if (candidates.length > 1 && indistinguishableBases(candidates)) {
          // Identical bases (white quarterstaffs bought in bulk): the oldest
          // takes the result — nothing on the item could tell them apart.
          target = candidates[0];
          toast.notify(
            `${candidates.length} identical bases — recorded on the oldest. Use “Paste result” on a row to pick another.`,
          );
        } else if (candidates.length > 1) {
          toast.error(
            `${candidates.length} bases match this result — click “Paste result” on the right row first.`,
          );
          return;
        } else {
          const any = matchResultToItems(parsed, items);
          setUnmatched({
            parsed,
            why:
              any.length > 0
                ? "That item is already sold or scrapped."
                : "Couldn't match this to an item in the batch.",
          });
          requestAnimationFrame(() =>
            document
              .getElementById("batch-paste")
              ?.scrollIntoView({ block: "center", behavior: "smooth" }),
          );
          return;
        }
      }
      if (!target) return;
      if (isEarlierCapture(target, parsed)) {
        toast.notify("That's an earlier capture of this item, already in its history.");
        return;
      }
      const grade = gradeItem(rulesFor(craft, variant), parsed, weights);
      await captureResult(target.id, parsed, grade);
      setArmedId(undefined);
      setUnmatched(undefined);
      onCaptured(target.id);
      if (!parsed.hasAdvancedInfo && parsed.modifiers.length > 0) {
        toast.error(
          "Result captured without tier data — enable Advanced Mod Descriptions for grading.",
        );
      }
    },
    [armedId, armedNew, items, craft, variant, weights, parse, toast, onCaptured, onNewBase],
  );
  usePageItemPaste(readOnly ? undefined : onPaste);

  // "Paste result" on a row: take the item straight off the clipboard so the
  // click is the whole action. When the browser withholds the clipboard or it
  // holds no item, arm the row and let the next Ctrl+V land on it as before.
  const pasteResultFor = useCallback(
    async (item: Item) => {
      let text = "";
      try {
        text = await navigator.clipboard.readText();
      } catch {
        // Permission denied or unsupported — fall through to arming.
      }
      if (looksLikeItemText(text)) {
        await onPaste(text, item);
        return;
      }
      setArmedId((a) => (a === item.id ? undefined : item.id));
    },
    [onPaste],
  );

  // "Add another item": straight off the clipboard when it holds an item the
  // batch does not have yet (a stale copy of one it has must not become a
  // second item); otherwise the next Ctrl+V is the new base.
  const addAnother = useCallback(async () => {
    let text = "";
    try {
      text = await navigator.clipboard.readText();
    } catch {
      // Permission denied or unsupported — fall through to arming.
    }
    const known = (raw: string) =>
      items.some((i) => i.base.raw.trim() === raw || i.result?.raw.trim() === raw);
    if (looksLikeItemText(text) && !known(text.trim())) {
      await onNewBase(parse(text));
      return;
    }
    setArmedId(undefined);
    setUnmatched(undefined);
    setArmedNew(true);
  }, [items, onNewBase, parse]);

  const cancel = useCallback(() => {
    setArmedId(undefined);
    setUnmatched(undefined);
    setArmedNew(false);
  }, []);

  const pending = armedId !== undefined || unmatched !== undefined || armedNew;
  useEffect(() => {
    if (!pending) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancel();
    };
    // Capture phase: row action wrappers stop propagation of bubbling key events.
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [pending, cancel]);

  return { armedId, armedNew, unmatched, pending, onPaste, pasteResultFor, addAnother, cancel };
}
