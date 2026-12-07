import { describe, expect, it, vi } from "vitest";
import { sharedLiveQuery } from "./live";
import { ForgeDB } from "./schema";

// Wait for the live query to deliver, not for a fixed time: a fresh IndexedDB
// can take longer than any small delay to open when the whole suite runs.
const eventually = (check: () => void) => vi.waitFor(check, { timeout: 2000, interval: 5 });

describe("sharedLiveQuery", () => {
  it("follows writes while read, and forgets its value once nobody has read it for a while", async () => {
    const db = new ForgeDB(`test-${crypto.randomUUID()}`);
    const q = sharedLiveQuery(() => db.settings.toArray(), 100);
    const stop = q.subscribe(() => {});
    await eventually(() => expect(q.get()).toEqual([]));

    await db.settings.put({ key: "a", value: 1 });
    await eventually(() => expect(q.get()).toEqual([{ key: "a", value: 1 }]));

    // Unread but still warm: the next reader gets the value at once.
    stop();
    const again = q.subscribe(() => {});
    expect(q.get()).toEqual([{ key: "a", value: 1 }]);
    again();

    // Cold: a write it no longer sees can never be shown from its cache.
    await new Promise((r) => setTimeout(r, 150));
    await db.settings.put({ key: "a", value: 2 });
    expect(q.get()).toBeUndefined();
    q.subscribe(() => {});
    await eventually(() => expect(q.get()).toEqual([{ key: "a", value: 2 }]));
    db.close();
  });
});
