"use client";

import { INVITE_DAYS, inviteMessage, inviteState } from "@calendy/core";
import { useState, useTransition } from "react";
import { Button } from "@/components/button";
import { useNow } from "@/lib/use-minute";
import { createInvite, revokeInvite } from "./actions";
import type { Invite } from "./queries";

const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Create, copy and cancel invite links (issue #4, D-083). */
export function InviteAdmin({ invites }: { invites: Invite[] }) {
  const now = useNow();
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function create() {
    setProblem(null);
    setCopied(false);
    startTransition(async () => {
      const outcome = await createInvite();
      if (!outcome.ok) setProblem(outcome.message);
      else setLink(`${window.location.origin}/invite/${outcome.token}`);
    });
  }

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setProblem("Your browser didn’t allow copying. Select the link and copy it yourself.");
    }
  }

  const waiting = now ? invites.filter((i) => inviteState(i, now).state === "waiting").length : 0;

  return (
    <>
      <section aria-labelledby="new-invite" className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <h2 id="new-invite" className="font-display text-[1.75rem] leading-tight font-semibold">
          Invite someone to Calendy
        </h2>
        <p className="mt-1 text-muted">
          Each link lets one person set up an account, and works for {INVITE_DAYS} days. Send it however you like,
          for example on WhatsApp. Calendy doesn’t email it.
        </p>
        <Button type="button" label="Create invite link" busy={pending} busyLabel="Creating…" className="mt-4" onClick={create} />

        {link ? (
          <div className="mt-5 flex flex-col gap-3 rounded-xl bg-sage p-4">
            <label htmlFor="invite-link" className="text-sm font-semibold">
              New invite link
            </label>
            <input
              id="invite-link"
              readOnly
              value={link}
              onFocus={(e) => e.currentTarget.select()}
              className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 font-mono text-sm text-ink"
            />
            <div className="flex flex-wrap gap-2">
              <Button type="button" label={copied ? "Copied" : "Copy link"} onClick={copy} />
              <a
                href={`https://wa.me/?text=${encodeURIComponent(inviteMessage(link))}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center rounded-full px-5 text-[15px] font-semibold text-accent hover:bg-surface"
              >
                Share on WhatsApp
              </a>
            </div>
            <p className="text-sm text-muted">This link is shown only now. If you lose it, cancel it below and make a new one.</p>
          </div>
        ) : null}
        {problem ? (
          <p role="alert" className="mt-3 text-sm text-danger">
            {problem}
          </p>
        ) : null}
      </section>

      <section aria-labelledby="invites">
        <h2 id="invites" className="mb-2 flex items-center gap-2 text-sm font-bold text-muted">
          Invite links
          {waiting ? <span className="rounded-full bg-line px-2 py-px text-xs">{waiting} waiting</span> : null}
        </h2>
        {invites.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line-strong px-4 py-6 text-center text-muted">
            No invite links yet.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-tile">
            {invites.map((invite) => (
              <InviteRow key={invite.id} invite={invite} now={now} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function InviteRow({ invite, now }: { invite: Invite; now: Date | null }) {
  const [pending, startTransition] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);
  const status = now ? inviteState(invite, now) : null;
  const dot = { waiting: "bg-status-blue", used: "bg-accent", expired: "bg-status-neutral", revoked: "bg-status-neutral" };

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 font-semibold">
          {status ? <span aria-hidden="true" className={`size-2 rounded-full ${dot[status.state]}`} /> : null}
          {status?.text}
        </p>
        {/* In the browser's own time zone, so only once it's running there (the server's clock differs). */}
        <p className="text-sm text-muted">{now ? `Created ${dateFormat.format(new Date(invite.createdAt))}` : "\u00a0"}</p>
        {problem ? (
          <p role="alert" className="text-sm text-danger">
            {problem}
          </p>
        ) : null}
      </div>
      {status?.state === "waiting" ? (
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const outcome = await revokeInvite(invite.id);
              if (!outcome.ok) setProblem(outcome.message ?? null);
            })
          }
          className="rounded-full px-4 py-2 text-sm font-semibold text-danger hover:bg-(--pill-red-bg) disabled:opacity-60"
        >
          {pending ? "Cancelling…" : "Cancel link"}
        </button>
      ) : null}
    </li>
  );
}
