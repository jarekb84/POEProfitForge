import { describe, expect, it } from "vitest";
import { sharedLiveQuery } from "./live";
import { ForgeDB } from "./schema";

const settle = () => new Promise((r) => setTimeout(r, 30));

describe("sharedLiveQuery", () => {
  it("follows writes while read, and forgets its value once nobody has read it for a while", async () => {
    const db = new ForgeDB(`test-${crypto.randomUUID()}`);
    const q = sharedLiveQuery(() => db.settings.toArray(), 100);
    const stop = q.subscribe(() => {});
    await settle();
    expect(q.get()).toEqual([]);

    await db.settings.put({ key: "a", value: 1 });
    await settle();
    expect(q.get()).toEqual([{ key: "a", value: 1 }]);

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
    await settle();
    expect(q.get()).toEqual([{ key: "a", value: 2 }]);
    db.close();
  });
});
