"use client";

import { deviceTimeZone, formatDayHeading, localDateIn } from "@calendy/core";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** "Sunday, 29 November" in the visitor's own time zone, so it's worked out in the browser (D-026). */
export function DayHeading() {
  const heading = useSyncExternalStore(
    subscribe,
    () => formatDayHeading(localDateIn(new Date(), deviceTimeZone())),
    () => null,
  );
  return (
    <p className="min-h-6 text-sm font-medium text-muted" data-testid="day-heading">
      {heading}
    </p>
  );
}
