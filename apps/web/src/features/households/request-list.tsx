"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/button";
import { answerRequest } from "./actions";
import type { IncomingRequest } from "./queries";

/** Requests to join someone's Household, each with Join and No thanks (D-045). */
export function RequestList({ requests, goTo }: { requests: IncomingRequest[]; goTo?: string }) {
  return (
    <ul className="flex flex-col gap-3">
      {requests.map((request) => (
        <RequestCard key={request.id} request={request} goTo={goTo} />
      ))}
    </ul>
  );
}

function RequestCard({ request, goTo }: { request: IncomingRequest; goTo?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [choice, setChoice] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  function answer(accept: boolean) {
    setChoice(accept);
    setError(null);
    startTransition(async () => {
      const outcome = await answerRequest(request.id, accept);
      if (!outcome.ok) setError(outcome.message);
      else if (accept && goTo) router.push(goTo);
    });
  }

  const who = request.askedByName ? `${request.askedByName} (@${request.askedByUsername})` : "Someone";
  return (
    <li className="rounded-2xl border border-line bg-surface p-5">
      <p className="text-[15px] leading-snug">
        {who} asked you to join <strong className="font-semibold">{request.householdName}</strong>.
      </p>
      <p className="mt-1 text-sm text-muted">You’ll see what its Members share, and they’ll be able to give you Reminders.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          type="button"
          label={`Join ${request.householdName}`}
          busy={pending && choice === true}
          busyLabel="Joining…"
          disabled={pending}
          onClick={() => answer(true)}
        />
        <Button
          type="button"
          variant="quiet"
          label="No thanks"
          busy={pending && choice === false}
          busyLabel="Declining…"
          disabled={pending}
          onClick={() => answer(false)}
        />
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </li>
  );
}
