"use client";

/**
 * Toasts (§4.9): confirm the visitor's own actions only. Polite, never take focus, 5 s (8 s or more
 * when the toast carries an action), paused on hover, focus or a hidden tab. The action must also
 * exist in place on the page. Errors that need action are inline, never toasts.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CloseIcon } from "./icons";

export const TOAST_DURATION_MS = 5000;
export const TOAST_ACTION_DURATION_MS = 8000;

export interface ToastAction {
  label: string;
  onAction: () => void;
}

export interface ToastOptions {
  message: string;
  action?: ToastAction;
  /** Override the duration (never shorter than the defaults above). */
  durationMs?: number;
}

interface ToastRecord extends ToastOptions {
  id: number;
  closing: boolean;
}

interface ToastApi {
  show: (options: ToastOptions) => number;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

/** `const toast = useToast(); toast.show({ message: "Saved to your list." })` */
export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast must be used inside <ToastProvider> (rendered by the root layout).");
  return api;
}

export function toastDuration(options: Pick<ToastOptions, "action" | "durationMs">): number {
  const floor = options.action ? TOAST_ACTION_DURATION_MS : TOAST_DURATION_MS;
  return Math.max(floor, options.durationMs ?? floor);
}

const EXIT_MS = 160;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const nextId = useRef(1);

  const remove = useCallback((id: number) => setToasts((all) => all.filter((t) => t.id !== id)), []);

  const dismiss = useCallback(
    (id: number) => {
      setToasts((all) => all.map((t) => (t.id === id ? { ...t, closing: true } : t)));
      window.setTimeout(() => remove(id), EXIT_MS);
    },
    [remove],
  );

  const show = useCallback((options: ToastOptions) => {
    const id = nextId.current++;
    setToasts((all) => [...all.slice(-2), { ...options, id, closing: false }]);
    // Clear then set so a repeated message is announced again.
    setAnnouncement("");
    window.setTimeout(() => setAnnouncement(options.message), 50);
    return id;
  }, []);

  const api = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>
      <section aria-label="Notifications" className="contents">
        {toasts.length > 0 ? (
          <ol className="toast-region">
            {toasts.map((toast) => (
              <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
            ))}
          </ol>
        ) : null}
      </section>
    </ToastContext.Provider>
  );
}

function ToastItem({ toast, onDismiss }: { toast: ToastRecord; onDismiss: (id: number) => void }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const remaining = useRef(toastDuration(toast));

  useEffect(() => {
    const onVisibility = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const paused = hovered || focused || hidden || toast.closing;

  useEffect(() => {
    if (paused) return;
    const started = Date.now();
    const timer = window.setTimeout(() => onDismiss(toast.id), remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (Date.now() - started));
    };
  }, [paused, onDismiss, toast.id]);

  return (
    <li
      className="toast"
      data-state={toast.closing ? "closing" : "open"}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <p className="flex-1 py-0.5">{toast.message}</p>
      {toast.action ? (
        <button
          type="button"
          className="btn btn-text -my-2.5 shrink-0 text-link"
          onClick={() => {
            toast.action?.onAction();
            onDismiss(toast.id);
          }}
        >
          {toast.action.label}
        </button>
      ) : null}
      <button type="button" className="btn btn-text -my-2.5 min-w-11 shrink-0 text-text no-underline" onClick={() => onDismiss(toast.id)}>
        <CloseIcon />
        <span className="sr-only">Dismiss notification</span>
      </button>
    </li>
  );
}
