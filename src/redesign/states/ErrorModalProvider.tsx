"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ApiError, classify, friendly, type ErrorKind, type FriendlyError } from "@/redesign/lib/errors";
import { ErrorModal } from "./ErrorModal";

export interface ShowOptions {
  /** Runs on the primary button. May be async; the button shows a busy state while it runs. */
  onRetry?: () => void | Promise<void>;
  onSecondary?: () => void;
  details?: string[];
}

interface Ctx {
  show: (kind: ErrorKind | FriendlyError, opts?: ShowOptions) => void;
  /** Classify any thrown value and show the right friendly message. */
  showError: (err: unknown, opts?: ShowOptions) => void;
  close: () => void;
}

const ErrorModalContext = createContext<Ctx | null>(null);

export function ErrorModalProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<{ error: FriendlyError; opts: ShowOptions } | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const kindRef = useRef<ErrorKind | null>(null);
  const showCount = useRef(0);
  useEffect(() => {
    kindRef.current = state?.error.kind ?? null;
  }, [state]);

  const show = useCallback((kind: ErrorKind | FriendlyError, opts: ShowOptions = {}) => {
    showCount.current += 1;
    setState({ error: typeof kind === "string" ? friendly(kind) : kind, opts });
    setOpen(true);
  }, []);

  const showError = useCallback(
    (err: unknown, opts: ShowOptions = {}) => {
      const kind = classify(err);
      const details = err instanceof ApiError && err.fieldErrors ? Object.values(err.fieldErrors) : opts.details;
      show(kind, { ...opts, details });
    },
    [show],
  );

  const close = useCallback(() => setOpen(false), []);

  // Network awareness: tell people when they go offline, quietly close when they are back.
  useEffect(() => {
    const off = () => show("offline", { onRetry: () => { if (navigator.onLine) setOpen(false); } });
    const on = () => { if (kindRef.current === "offline") setOpen(false); };
    window.addEventListener("offline", off);
    window.addEventListener("online", on);
    return () => {
      window.removeEventListener("offline", off);
      window.removeEventListener("online", on);
    };
  }, [show]);

  const onPrimary = useCallback(async () => {
    if (!state) return;
    const k = state.error.kind;
    if (k === "session-expired") {
      setOpen(false);
      router.push(`/login?callbackUrl=${encodeURIComponent(location.pathname)}`);
      return;
    }
    if (k === "not-found") {
      setOpen(false);
      router.push("/");
      return;
    }
    if (state.opts.onRetry) {
      const before = showCount.current;
      try {
        setBusy(true);
        await state.opts.onRetry();
        // Close only if the retry did not raise a new message.
        if (showCount.current === before) setOpen(false);
      } catch {
        // Keep the modal open; the retry handler may show a new error.
      } finally {
        setBusy(false);
      }
      return;
    }
    setOpen(false);
  }, [router, state]);

  const value = useMemo(() => ({ show, showError, close }), [show, showError, close]);

  return (
    <ErrorModalContext.Provider value={value}>
      {children}
      <ErrorModal
        open={open}
        error={state?.error ?? null}
        details={state?.opts.details}
        busy={busy}
        onClose={close}
        onPrimary={onPrimary}
        onSecondary={state?.opts.onSecondary ? () => { state.opts.onSecondary?.(); close(); } : undefined}
      />
    </ErrorModalContext.Provider>
  );
}

/** useErrorModal(): show a friendly error from anywhere in the client tree. */
export function useErrorModal() {
  const ctx = useContext(ErrorModalContext);
  if (!ctx) throw new Error("useErrorModal must be used inside ErrorModalProvider");
  return ctx;
}
