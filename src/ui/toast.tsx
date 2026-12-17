// Toasts: short notes in the corner that never block — done, failed, or worth a second look.
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";

interface Toast {
  id: number;
  text: string;
  kind: "info" | "warn" | "error";
}

interface ToastApi {
  notify: (text: string) => void;
  /** Worth a second look, not a failure: stays a few seconds, then goes. */
  warn: (text: string) => void;
  error: (text: string) => void;
}

const SHOWN_MS: Record<Toast["kind"], number> = { info: 2600, warn: 5000, error: 6000 };

const Ctx = createContext<ToastApi>({ notify: () => {}, warn: () => {}, error: () => {} });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: Toast["kind"]) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), SHOWN_MS[kind]);
  }, []);
  const api = useMemo<ToastApi>(
    () => ({
      notify: (t) => push(t, "info"),
      warn: (t) => push(t, "warn"),
      error: (t) => push(t, "error"),
    }),
    [push],
  );
  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.kind}`}>
            {t.text}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast(): ToastApi {
  return useContext(Ctx);
}

/** Runs an async action and reports failure as a toast instead of an unhandled rejection. */
export function useGuarded(): (fn: () => unknown, okText?: string) => Promise<void> {
  const toast = useToast();
  return useCallback(
    async (fn, okText) => {
      try {
        await fn();
        if (okText) toast.notify(okText);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : String(e));
      }
    },
    [toast],
  );
}
