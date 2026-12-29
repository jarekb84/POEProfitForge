// ==UserScript==
// @name         Profit Forge: meetthemarket.gg premiums
// @namespace    profit-forge
// @version      1.1.0
// @description  Shows how much likelier each modifier is on dear items, sorts by it, and copies the page for Profit Forge.
// @match        https://meetthemarket.gg/*
// @match        https://www.meetthemarket.gg/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

// Long bars there mean "common". This works out what they don't show: how many dear items have a
// modifier against how many you'd expect from how common it is. 1x is ordinary, 3x and up is what
// people pay for. It reads the page and nothing else.
(() => {
  const textOf = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
  /** "5 963 items", and "10k+ items" where the site stops counting. */
  const countIn = (el) => {
    const said = textOf(el);
    const count = Number(said.replace(/[^\d]/g, "")) || 0;
    return { count: /\dk\b/i.test(said) ? count * 1000 : count, orMore: said.includes("+") };
  };
  const BUTTON =
    "padding:3px 10px;border:1px solid #c9a55a;border-radius:3px;background:#17130e;" +
    "color:#ecd08a;font:600 12px sans-serif;cursor:pointer";

  /** One modifier's row: its name, a tag, and "5 963 items" on each side of the line. */
  const readRow = (row) => {
    const [label, bars] = row.children;
    if (!label || !bars) return undefined;
    const name = label.querySelector("span.font-mono");
    // The left half ends at the line; the right half starts there.
    const halves = [...bars.children].filter((el) => el.getAttribute("aria-hidden") !== "true");
    if (!name || halves.length !== 2) return undefined;
    const tag = textOf(label).slice(textOf(name).length).trim();
    const below = countIn(halves[0].querySelector("span"));
    return {
      row,
      text: textOf(name),
      tag: tag || undefined,
      below: below.count,
      above: countIn(halves[1].querySelector("span")).count,
      orMore: below.orMore || undefined,
    };
  };

  /** Each list of modifiers on the page (prefixes, suffixes), as rows. */
  const readLists = () => {
    const lists = new Map();
    for (const row of document.querySelectorAll("div.grid")) {
      const mod = readRow(row);
      if (!mod) continue;
      const list = row.parentElement;
      lists.set(list, [...(lists.get(list) ?? []), mod]);
    }
    return lists;
  };

  /** The same sum as Profit Forge's own (features/worth/premium.ts). */
  const timesOf = (mod, dearShare) => (mod.above + 1) / (mod.below * dearShare + 1);

  let sorted = false;
  let drawnFor = "";

  const draw = () => {
    const lists = readLists();
    const all = [...lists.values()].flat();
    bar.style.display = all.length > 0 ? "flex" : "none";
    const above = all.reduce((n, m) => n + m.above, 0);
    const below = all.reduce((n, m) => n + m.below, 0);
    // The line is the 90th percentile. With counts cut off at 10k+, that is all there is to go by.
    const dearShare = all.some((m) => m.orMore) ? 1 / 9 : below ? above / below : 0;
    const state = `${sorted}|${all.map((m) => `${m.text}${m.tag}${m.above}/${m.below}`).join("|")}`;
    if (state === drawnFor && all.every((m) => m.row.querySelector(".profit-forge-times"))) return;
    drawnFor = state;
    for (const [list, mods] of lists) {
      list.style.display = "flex";
      list.style.flexDirection = "column";
      for (const mod of mods) {
        const times = timesOf(mod, dearShare);
        let badge = mod.row.querySelector(".profit-forge-times");
        if (!badge) {
          badge = document.createElement("span");
          badge.className = "profit-forge-times";
          mod.row.style.position = "relative";
          mod.row.append(badge);
        }
        const share = Math.round((100 * mod.above) / (mod.above + mod.below || 1));
        const most = mod.orMore ? "at most " : "";
        badge.textContent = `${most && "≤"}${times >= 10 ? Math.round(times) : times.toFixed(1)}×  ${most && "≤"}${share}%`;
        badge.title = `${most}${share}% of the items with it are over the line, ${most}${times.toFixed(1)} times as many dear ones as its commonness explains.`;
        badge.style.cssText =
          "position:absolute;right:6px;top:50%;transform:translateY(-50%);z-index:30;white-space:pre;" +
          `padding:1px 6px;border-radius:3px;background:#17130e;font:600 11px monospace;color:${times >= 3 ? "#ecd08a" : "#8d8474"}`;
        // The page's own order comes back by dropping this one.
        mod.row.style.order = sorted ? String(-Math.round(times * 100)) : "";
      }
    }
  };

  const bar = document.createElement("div");
  bar.id = "profit-forge-bar";
  bar.style.cssText = "position:fixed;right:18px;bottom:18px;z-index:9999;display:none;gap:8px";
  const addButton = (text, onClick) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.style.cssText = BUTTON;
    button.addEventListener("click", () => onClick(button));
    bar.append(button);
  };
  addButton("Sort by premium", (button) => {
    sorted = !sorted;
    button.textContent = sorted ? "Sort as before" : "Sort by premium";
    draw();
  });
  addButton("Copy for Profit Forge", async (button) => {
    const mods = [...readLists().values()].flat().map(({ row: _, ...mod }) => mod);
    const title = textOf(document.querySelector("h1")) || document.title;
    try {
      await navigator.clipboard.writeText(
        JSON.stringify({ profitForge: "premium-page", title, url: location.href, mods }),
      );
      button.textContent = `Copied ${mods.length}`;
    } catch {
      button.textContent = "Clipboard refused";
    }
    setTimeout(() => {
      button.textContent = "Copy for Profit Forge";
    }, 2500);
  });
  document.body.append(bar);
  draw();
  setInterval(draw, 1000);
})();
