"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";

// A short message at the bottom of the screen ("Marked Done"), or a problem worth knowing about.

type Tone = "ok" | "problem";
type Toast = { id: number; text: string; tone: Tone };
const ToastContext = createContext<(text: string, tone?: Tone) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = useCallback((text: string, tone: Tone = "ok") => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer.current);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        {toast ? (
          <p
            key={toast.id}
            className={`bubble-in flex max-w-md items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold shadow-[0_12px_30px_-12px_rgb(23_54_42/0.6)] ${
              toast.tone === "ok" ? "bg-forest-deep text-on-forest" : "bg-danger text-white"
            }`}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2}>
              {toast.tone === "ok" ? (
                <path d="M3.5 8.5l3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <path d="M8 4v5M8 11.5v.5" strokeLinecap="round" />
              )}
            </svg>
            {toast.text}
          </p>
        ) : null}
      </div>
    </ToastContext>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
