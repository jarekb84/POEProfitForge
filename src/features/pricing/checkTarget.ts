/**
 * Which check a copied results page answers: the last one opened, else the
 * first the open item needs. Several items can be open at once (inventory),
 * and only one of them may take the paste. Kept outside React: it is read
 * when a paste happens, never rendered.
 */
export interface CheckTarget {
  itemId: string;
  buildId: string;
}

let target: CheckTarget | undefined;

export function aimCheck(next: CheckTarget): void {
  target = next;
}

/** The build whose check is waiting on `itemId`, if the paste is this item's. */
export function checkFor(itemId: string): string | undefined {
  return target?.itemId === itemId ? target.buildId : undefined;
}

/** The item closed: a paste is no longer its. */
export function dropCheck(itemId: string): void {
  if (target?.itemId === itemId) target = undefined;
}
