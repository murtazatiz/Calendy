"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";

// A short confirmation at the bottom of the screen ("Marked Done"), used by the homepage demos.

type Toast = { id: number; text: string };
const ToastContext = createContext<(text: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = useCallback((text: string) => {
    setToast({ id: Date.now(), text });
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
            className="bubble-in flex items-center gap-2 rounded-full bg-forest-deep px-4 py-2.5 text-sm font-semibold text-on-forest shadow-[0_12px_30px_-12px_rgb(23_54_42/0.6)]"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M3.5 8.5l3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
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
