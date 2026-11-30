"use client";

import { deviceTimeZone } from "@calendy/core";
import { useEffect } from "react";
import { setTimeZone } from "./actions";

/** Tells the server when this device is in a different time zone, so Alerts follow the person (D-026). */
export function TimeZoneSync({ current }: { current: string }) {
  useEffect(() => {
    const zone = deviceTimeZone();
    if (zone !== current) void setTimeZone(zone);
  }, [current]);
  return null;
}
