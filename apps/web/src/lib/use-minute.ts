"use client";

import { useSyncExternalStore } from "react";

// The current minute, read in the browser so dates and times follow the person's own clock
// and time zone (D-026). Null while the server renders; ticks over without a reload.

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 15_000);
  const wake = () => document.visibilityState === "visible" && onChange();
  document.addEventListener("visibilitychange", wake);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", wake);
  };
}

const currentMinute = () => Math.floor(Date.now() / 60_000);

/** The time now, to the minute, or null during server rendering. */
export function useNow(): Date | null {
  const minute = useSyncExternalStore(subscribe, currentMinute, () => null);
  return minute === null ? null : new Date(minute * 60_000);
}
