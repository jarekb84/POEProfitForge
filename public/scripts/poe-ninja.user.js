// ==UserScript==
// @name         Profit Forge: poe.ninja lists
// @namespace    profit-forge
// @version      1.0.0
// @description  A copy button on each filter list of a poe.ninja builds page, for Profit Forge.
// @match        https://poe.ninja/poe2/builds/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

// A list draws only the rows in view, so a copy scrolls through that one list and puts it back.
// It reads the page and nothing else: no requests, no filters changed.
(() => {
  const textOf = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
  const drawn = () =>
    new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));

  const readRow = (li) => {
    const cell = li.querySelector(".filter-list-cell");
    // The bar behind the row has the exact share; the text is rounded.
    const exact = /([\d.]+)%/.exec(cell?.style.background ?? "")?.[1];
    const shown = /[\d.]+/.exec(textOf(li.querySelector(".filter-percentage")))?.[0];
    const pct = Number(exact ?? shown);
    const chosen = li.dataset.filterSelected === "true";
    // A chosen filter has no share of its own: everyone listed has it.
    return { text: li.dataset.filterKey, pct: chosen || !Number.isFinite(pct) ? undefined : pct };
  };

  const readList = async (section) => {
    const list = section.querySelector(".filter-list");
    const found = new Map();
    const collect = () => {
      for (const li of list.querySelectorAll("li[data-filter-key]"))
        found.set(li.dataset.filterKey, readRow(li));
    };
    const before = list.scrollTop;
    const step = Math.max(list.clientHeight - 40, 40);
    for (let top = 0; top < list.scrollHeight; top += step) {
      list.scrollTop = top;
      await drawn();
      collect();
    }
    list.scrollTop = before;
    return [...found.values()];
  };

  const copy = async (section, button) => {
    const dimension = section.querySelector("li[data-filter-dimension]")?.dataset.filterDimension;
    const mods = await readList(section);
    const characters = /Found ([\d,]+) characters/.exec(textOf(document.body))?.[1];
    const data = {
      profitForge: "ninja-list",
      dimension,
      title: textOf(section.querySelector("h2")),
      url: location.href,
      characters: characters ? Number(characters.replace(/,/g, "")) : undefined,
      mods,
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(data));
      button.textContent = `Copied ${mods.length}`;
    } catch {
      button.textContent = "Clipboard refused";
    }
    setTimeout(() => {
      button.textContent = "Copy";
    }, 2500);
  };

  // The page redraws its lists as filters change, and new ones come without a button.
  const addButtons = () => {
    for (const wrapper of document.querySelectorAll('[data-filter-list="true"]')) {
      const section = wrapper.closest("section");
      const header = section?.querySelector("header");
      if (!header || header.querySelector(".profit-forge-copy")) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "profit-forge-copy";
      button.textContent = "Copy";
      button.title = "Copy this list for Profit Forge";
      button.style.cssText =
        "margin-left:auto;padding:1px 8px;border:1px solid #c9a55a;border-radius:3px;" +
        "background:#17130e;color:#ecd08a;font:600 11px sans-serif;cursor:pointer";
      button.addEventListener("click", () => copy(section, button));
      header.append(button);
    }
  };
  addButtons();
  setInterval(addButtons, 1000);
})();
