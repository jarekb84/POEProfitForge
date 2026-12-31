// A page's choice (a grouping, a filter) kept while the app is open: leaving the page and coming back finds it; a reload starts over.
import { useState } from "react";

const remembered = new Map<string, unknown>();

/** `useState` whose value outlives the component, under `key`. */
export function useRemembered<T>(key: string, initial: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() =>
    remembered.has(key) ? (remembered.get(key) as T) : initial,
  );
  return [
    value,
    (next) => {
      remembered.set(key, next);
      setValue(next);
    },
  ];
}
