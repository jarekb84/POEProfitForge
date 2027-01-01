/**
 * The persisted shape of a batch and its items: what was bought, what went
 * into it, what came out, what it was asked and sold for. What those figures
 * add up to is `item.ts`. Stored and backed up as is: a change that isn't
 * purely additive goes with a migration in `src/db/schema.ts`.
 */
import type { Id, Timestamp } from "./common";
import type { GradeResult } from "./grade";
import type { ParsedItem } from "./item-text/types";
import type { MustHave } from "./market";
import type { CurrencyName, FrozenMoney } from "./money";

export type BatchStage = "acquisition" | "crafting" | "pricing" | "done";

export interface Batch {
  id: Id;
  craftId: Id;
  variantId: Id;
  /**
   * The economy this batch was run in. Set from the selected league at
   * creation and never changed; items inherit it through `batchId`. Every
   * frozen figure on an item is in this league's divines.
   */
  league: string;
  /** Sequential per league, matching how batches were numbered in the spreadsheet. */
  number: number;
  label?: string;
  /** Free text: what this run taught, why it went the way it did. */
  notes?: string;
  stage: BatchStage;
  /** Rates currently used to price material applications. Refreshed deliberately. */
  craftSnapshotId?: Id;
  createdAt: Timestamp;
  craftingStartedAt?: Timestamp;
  pricingStartedAt?: Timestamp;
  closedAt?: Timestamp;
}

/** A quantity of a currency applied to one item, priced at the moment of use. */
export interface MaterialApplication {
  id: Id;
  currency: CurrencyName;
  qty: number;
  /** Opportunity cost of one unit, in divines, frozen. */
  divineEach: number;
  snapshotId: Id;
  appliedAt: Timestamp;
}

interface Sale {
  price: FrozenMoney;
  soldAt: Timestamp;
  /** `soldAt` is the trade site's own time. Absent: when it was recorded here, so it sold no later. */
  exact?: true;
}

/**
 * "scrapped": vendored for gold — not worth crafting further or never sold.
 * Its costs stay in the batch as a loss; it leaves the crafting and selling
 * lists. Reversible.
 */
export type ItemStatus = "base" | "crafted" | "sold" | "scrapped";

/** An asking price as typed, frozen to divines at the moment it was set. */
export interface ExpectedPrice {
  price: FrozenMoney;
  at: Timestamp;
  /**
   * A suggested cut: what the schedule said to the fraction, in divines, and
   * the moment it was read for. The price is that, rounded; the slide goes on
   * from here, so roundings don't add up. Absent on a price of one's own.
   */
  slid?: { divine: number; at: Timestamp };
  /** What the app suggested at the time, and why. Absent = it had nothing to go on. */
  basis?: PriceBasis;
}

/** Why an item was priced as it was, kept for repricing and to see whether suggestions beat guesses. */
export interface PriceBasis {
  /** In divines, at the asking price's snapshot. */
  suggested: number;
  /** True when the suggestion was taken as it stood. */
  accepted: boolean;
  buildId: Id;
  /** The build's name then: it may be renamed or removed since. */
  build: string;
  weightsId: Id;
  /** By the build's own weights since 1.17; the site's sum before. */
  score: number;
  /** The trade pages it rests on (`MarketPage.id`). */
  rungs: Id[];
  /** What listings had to have to count, since 1.18. */
  mustHaves?: MustHave[];
}

/** A result as it stood before a later re-paste replaced it, with the grade it had then. */
export interface ResultCapture {
  parsed: ParsedItem;
  capturedAt: Timestamp;
  grade?: GradeResult;
}

export interface Item {
  id: Id;
  batchId: Id;
  variantId: Id;
  craftId: Id;
  /** Status is derived from result/sale but stored so it can be indexed. */
  status: ItemStatus;
  /** The base as purchased. Never overwritten by the result. */
  base: ParsedItem;
  basePrice?: FrozenMoney;
  acquiredAt: Timestamp;
  applications: MaterialApplication[];
  /** The item as crafted — the latest capture. */
  result?: ParsedItem;
  resultCapturedAt?: Timestamp;
  grade?: GradeResult;
  /**
   * Every earlier capture, oldest first, kept when a re-paste replaces
   * `result`: a rare pasted after the additive crafting, then again after an
   * essence or desecration that may have removed something. Optional and
   * additive — items from before it simply have none.
   */
  resultHistory?: ResultCapture[];
  sale?: Sale;
  /**
   * What the user expected it to sell for, oldest first; the last is the
   * current asking price. A guess, not money spent or received: outside
   * cost and profit. Optional and additive.
   */
  expected?: ExpectedPrice[];
  /** When its price was last looked at and left as it was: no cut is suggested for a while. Optional and additive. */
  priceKeptAt?: Timestamp;
  /**
   * What a listing must have to compete with it, once changed by hand
   * (pricing/mustHaves.ts): by build, the same for each since 1.25. Absent:
   * each build's own pick, as it is now.
   */
  mustHaves?: Record<Id, MustHave[]>;
  /** The results page last copied for it, by build (`MarketPage.id`): the market it was priced against. */
  checked?: Record<Id, Id>;
  /** Set when the item was scrapped; cleared by un-scrapping. Never coexists with a sale. */
  scrapped?: { at: Timestamp };
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
