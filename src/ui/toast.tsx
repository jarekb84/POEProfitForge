// Toasts: short notes in the corner that never block — done, failed, or worth a second look — some with one thing to do about it.
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";

interface Toast {
  id: number;
  text: string;
  kind: "info" | "warn" | "error";
  action?: ToastAction;
}

interface ToastAction {
  label: string;
  run: () => unknown;
}

interface ToastApi {
  /** With an action it stays long enough to take it. */
  notify: (text: string, action?: ToastAction) => void;
  /** Worth a second look, not a failure: stays a few seconds, then goes. */
  warn: (text: string) => void;
  error: (text: string) => void;
}

const SHOWN_MS: Record<Toast["kind"], number> = { info: 2600, warn: 5000, error: 6000 };
const WITH_ACTION_MS = 12_000;

const Ctx = createContext<ToastApi>({ notify: () => {}, warn: () => {}, error: () => {} });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const drop = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback(
    (text: string, kind: Toast["kind"], action?: ToastAction) => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t, { id, text, kind, action }]);
      setTimeout(() => drop(id), action ? WITH_ACTION_MS : SHOWN_MS[kind]);
    },
    [drop],
  );
  const api = useMemo<ToastApi>(
    () => ({
      notify: (t, action) => push(t, "info", action),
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
            {t.action && (
              <button
                type="button"
                className="btn btn--sm toast__action"
                onClick={() => {
                  drop(t.id);
                  void t.action?.run();
                }}
              >
                {t.action.label}
              </button>
            )}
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
