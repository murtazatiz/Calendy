"use client";

import { deviceTimeZone, formatDayHeading, localDateIn } from "@calendy/core";
import { useNow } from "@/lib/use-minute";

/** "Sunday, 29 November" in the visitor's own time zone, so it's worked out in the browser (D-026). */
export function DayHeading() {
  const now = useNow();
  return (
    <p className="min-h-6 text-sm font-medium text-muted" data-testid="day-heading">
      {now ? formatDayHeading(localDateIn(now, deviceTimeZone())) : null}
    </p>
  );
}
