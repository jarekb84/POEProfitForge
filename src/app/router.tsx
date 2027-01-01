// Which page the address names: a tiny hash router, routes as plain data.
import { useEffect, useState } from "react";

/**
 * Tiny hash router. Routes are plain data so pages can link to each other
 * without a dependency. Add a variant to `Route` and a case to `parse`.
 */
export type Route =
  | { view: "crafts" }
  /** `focus`: what the tab should open and bring into view — a variant, a build's wish list. */
  | { view: "craft"; craftId: string; tab?: string; focus?: string }
  | { view: "batch"; batchId: string }
  | { view: "batches"; tab?: "open" | "closed" }
  /** `tab`: which of its views; absent, the first. */
  | { view: "inventory"; tab?: string }
  /** `tab`: which of its views; absent, the profit. */
  | { view: "summary"; tab?: string }
  | { view: "exchange" }
  | { view: "settings" };

function parse(hash: string): Route {
  const path = hash.replace(/^#\/?/, "");
  const [head = "", a, b, c] = path.split("/");
  switch (head) {
    case "craft":
      return a ? { view: "craft", craftId: a, tab: b, focus: c } : { view: "crafts" };
    case "batch":
      return a ? { view: "batch", batchId: a } : { view: "crafts" };
    case "batches":
      return { view: "batches", tab: a === "closed" ? "closed" : undefined };
    case "inventory":
      return { view: "inventory", tab: a };
    case "summary":
      return { view: "summary", tab: a };
    case "exchange":
      return { view: "exchange" };
    case "settings":
      return { view: "settings" };
    default:
      return { view: "crafts" };
  }
}

export function href(route: Route): string {
  switch (route.view) {
    case "crafts":
      return "#/crafts";
    case "craft":
      return `#/craft/${route.craftId}${route.tab ? `/${route.tab}${route.focus ? `/${route.focus}` : ""}` : ""}`;
    case "batch":
      return `#/batch/${route.batchId}`;
    case "batches":
      return route.tab === "closed" ? "#/batches/closed" : "#/batches";
    case "inventory":
      return route.tab ? `#/inventory/${route.tab}` : "#/inventory";
    case "summary":
      return route.tab ? `#/summary/${route.tab}` : "#/summary";
    case "exchange":
      return "#/exchange";
    case "settings":
      return "#/settings";
  }
}

export function navigate(route: Route): void {
  window.location.hash = href(route);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parse(window.location.hash));
  useEffect(() => {
    const on = () => setRoute(parse(window.location.hash));
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}
