// Profit Forge: copies the trade results already on this page as data.
// Run it yourself, in the browser's console or as a DevTools snippet (Sources > Snippets,
// Ctrl+Enter), after scrolling to load as many results as you want. It only reads the page:
// it sends nothing, asks the site for nothing and clicks nothing. Seller names are left out.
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

  const rows = [...document.querySelectorAll(".row[data-id]")];
  // "Showing 100 results (2287 matched)", or "Showing 16 results"
  const count = /Showing ([\d,]+) results?(?: \(([\d,]+) matched\))?/.exec(textOf(document.body));
  const total = count ? numberIn(count[2] ?? count[1]) : undefined;
  const page = {
    profitForge: "trade-page",
    // /trade2/search/poe2/<league>/<search>
    league: decodeURIComponent(location.pathname.split("/")[4] ?? "") || undefined,
    total,
    byPrice: rows[0]?.querySelector(".sorted-asc")?.dataset.field === "price",
    listings: rows.map(readListing),
  };

  if (rows.length === 0) return "No results on this page yet.";
  const json = JSON.stringify(page);
  // The console's own copy(); elsewhere the clipboard, which needs the page focused.
  if (typeof copy === "function") copy(json);
  else navigator.clipboard.writeText(json);
  return `Copied ${rows.length} of ${total ?? rows.length} results. Paste them into Profit Forge.`;
})();
