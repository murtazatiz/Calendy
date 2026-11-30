"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/button";
import { type AlertsState, currentAlertsState, turnOffAlerts, turnOnAlerts } from "./browser";

const DISMISSED = "calendy.alertsPromptDismissed";

const noChanges = () => () => {};
function readDismissed(): string | null {
  try {
    return localStorage.getItem(DISMISSED);
  } catch {
    return null;
  }
}

const BLOCKED_HELP =
  "Your browser is blocking Calendy’s notifications. To allow them, click the icon at the left of the address bar, then Notifications, then Allow.";

/** A card on Today offering Alerts on this computer. Permission is asked only after a tap (issue #13). */
export function AlertsPrompt() {
  const [state, setState] = useState<AlertsState | "failed" | null>(null);
  const stored = useSyncExternalStore(noChanges, readDismissed, () => "1");
  const [closed, setClosed] = useState(false);
  const dismissed = closed || stored === "1";
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    let live = true;
    currentAlertsState().then((s) => live && setState(s));
    return () => {
      live = false;
    };
  }, []);

  // Only offer Alerts where they're off; someone who blocked them already chose (Settings explains).
  if (state === null || dismissed || state === "unsupported" || (state === "on" && !busy) || (state === "blocked" && !asked)) {
    return null;
  }

  return (
    <aside aria-label="Alerts on this computer" className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
      {state === "off" ? (
        <>
          <p className="text-[15px]">
            <strong className="font-semibold">Get Alerts on this computer.</strong> Bills, medicines and due dates
            reach you even when Calendy isn’t open.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              label="Turn on Alerts"
              busy={busy}
              busyLabel="Turning on…"
              onClick={async () => {
                setBusy(true);
                setAsked(true);
                setState(await turnOnAlerts());
                setBusy(false);
              }}
            />
            <Button
              type="button"
              variant="quiet"
              label="Not now"
              onClick={() => {
                try {
                  localStorage.setItem(DISMISSED, "1");
                } catch {}
                setClosed(true);
              }}
            />
          </div>
        </>
      ) : (
        <p role={state === "on" ? "status" : "alert"} className={`text-[15px] ${state === "on" ? "" : "text-danger"}`}>
          {state === "on"
            ? "Alerts are on for this computer."
            : state === "blocked"
              ? BLOCKED_HELP
              : "This browser couldn’t turn on Alerts. Try again, or try another browser."}
        </p>
      )}
    </aside>
  );
}

/** The same switch in Settings. */
export function AlertsSetting() {
  const [state, setState] = useState<AlertsState | "failed" | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    currentAlertsState().then((s) => live && setState(s));
    return () => {
      live = false;
    };
  }, []);

  const words: Record<AlertsState | "failed", string> = {
    on: "On. Calendy’s Alerts arrive as notifications on this computer.",
    off: "Off on this computer.",
    blocked: BLOCKED_HELP,
    unsupported: "This browser can’t show Calendy’s notifications.",
    failed: "This browser couldn’t turn on Alerts. Try again, or try another browser.",
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[15px]" role="status">
        {state ? words[state] : "Checking…"}
      </p>
      {state === "off" || state === "failed" ? (
        <Button
          type="button"
          label="Turn on Alerts"
          busy={busy}
          busyLabel="Turning on…"
          className="self-start"
          onClick={async () => {
            setBusy(true);
            setState(await turnOnAlerts());
            setBusy(false);
          }}
        />
      ) : state === "on" ? (
        <Button
          type="button"
          variant="quiet"
          label="Turn off Alerts here"
          busy={busy}
          className="self-start"
          onClick={async () => {
            setBusy(true);
            setState(await turnOffAlerts());
            setBusy(false);
          }}
        />
      ) : null}
      <p className="text-sm text-muted">Calendy never emails Alerts. On your phone, the Android app will bring them.</p>
    </div>
  );
}
