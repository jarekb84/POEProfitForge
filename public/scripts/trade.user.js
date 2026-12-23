// ==UserScript==
// @name         Profit Forge: trade results
// @namespace    profit-forge
// @version      1.0.0
// @description  A button that copies the trade results already loaded on the page, for Profit Forge.
// @match        https://www.pathofexile.com/trade2/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

// It only reads the page, and only when you click: it sends nothing, asks the site for nothing,
// scrolls and clicks nothing. Seller names are left out.
(() => {
  const textOf = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
  const numberIn = (text) => {
    const found = /-?[\d,]*\.?\d+/.exec(text);
    return found ? Number(found[0].replace(/,/g, "")) : undefined;
  };

  const readModifier = (el) => ({
    text: textOf(el.querySelector(".s")),
    // "item-mod item-mod--desecrated"
    kind: /item-mod--(\w+)/.exec(el.className)?.[1],
    // "P2 [80—91]"
    tier: /^[PS]\d+/.exec(textOf(el.querySelector(".lc.l")))?.[0],
  });

  const readListing = (row) => {
    const names = [...row.querySelectorAll(".item-popup__header-line")].map(textOf);
    const extra = (field) =>
      numberIn(textOf(row.querySelector(`.itemPopupAdditional [data-field="${field}"]`)));
    // "Asking Price: 12×Divine Orb"
    const price = /([\d.,]+)\s*×\s*(.+)$/.exec(textOf(row.querySelector('[data-field="price"]')));
    const modifiers = [...row.querySelectorAll(".item-mod")].map(readModifier);
    const sum = modifiers.find((m) => m.kind === "pseudo" && m.text.startsWith("Sum:"));
    return {
      id: row.dataset.id.slice(0, 16),
      name: names[0],
      base: names[1],
      itemLevel: numberIn(textOf(row.querySelector('[data-field="ilvl"]'))),
      ar: extra("ar"),
      ev: extra("ev"),
      es: extra("es"),
      corrupted: [...row.querySelectorAll(".item-popup__content .lc")].some(
        (el) => textOf(el) === "Corrupted",
      ),
      modifiers: modifiers.filter((m) => m.kind !== "pseudo" && m.text),
      sum: sum && numberIn(sum.text),
      price: price && { amount: Number(price[1].replace(/,/g, "")), currency: price[2] },
      listed: textOf(row.querySelector('[data-field="indexed"] small')).replace(/^listed /, ""),
    };
  };

  const readPage = () => {
    const rows = [...document.querySelectorAll(".row[data-id]")];
    // "Showing 100 results (2287 matched)", or "Showing 16 results"
    const count = /Showing ([\d,]+) results?(?: \(([\d,]+) matched\))?/.exec(textOf(document.body));
    return {
      profitForge: "trade-page",
      // /trade2/search/poe2/<league>/<search>
      league: decodeURIComponent(location.pathname.split("/")[4] ?? "") || undefined,
      url: location.origin + location.pathname,
      total: count ? numberIn(count[2] ?? count[1]) : undefined,
      byPrice: rows[0]?.querySelector(".sorted-asc")?.dataset.field === "price",
      listings: rows.map(readListing),
    };
  };

  const LABEL = "Copy for Profit Forge";
  const button = document.createElement("button");
  button.type = "button";
  button.id = "profit-forge-copy";
  button.textContent = LABEL;
  button.title = "Copies the results loaded so far. Scroll first to load more.";
  button.style.cssText =
    "position:fixed;right:18px;bottom:18px;z-index:9999;padding:9px 14px;border:1px solid #c9a55a;" +
    "border-radius:3px;background:#17130e;color:#ecd08a;font:600 13px sans-serif;cursor:pointer";
  let timer;
  const say = (text) => {
    button.textContent = text;
    clearTimeout(timer);
    timer = setTimeout(() => {
      button.textContent = LABEL;
    }, 3000);
  };
  button.addEventListener("click", async () => {
    const page = readPage();
    if (page.listings.length === 0) return say("No results loaded yet");
    try {
      await navigator.clipboard.writeText(JSON.stringify(page));
      say(`Copied ${page.listings.length} of ${page.total ?? page.listings.length}`);
    } catch {
      say("The browser refused the clipboard");
    }
  });
  document.body.append(button);
})();
