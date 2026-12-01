"use client";

import {
  currencySymbol,
  describeLine,
  isItemKind,
  ITEM_KINDS,
  type ItemRef,
  type LineKey,
  nothingFoundMessage,
  providerLabel,
  readProblemMessage,
  RETRYABLE,
  type SuggestionLine,
  suggestionState,
  suggestionTitle,
} from "@calendy/core";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useId, useState, useTransition } from "react";
import { fieldClass } from "@/components/auth-shell";
import { Button, ButtonLink } from "@/components/button";
import { useToast } from "@/components/toast";
import type { Household } from "@/features/households/queries";
import { ItemEditor } from "@/features/items/item-editor";
import { useNow } from "@/lib/use-minute";
import { approveSuggestion, dismissSuggestion, fileByHand, retryReading } from "./actions";
import type { SuggestionView } from "./queries";

// To review (issues #21 and #22, D-050): each Suggestion as a card, the file beside one line per
// proposed thing. Lines can be unticked or edited; Approve saves exactly the ticked lines.

export function ReviewView({
  suggestions,
  households,
  items,
  personId,
  hasAiKey,
}: {
  suggestions: SuggestionView[];
  households: Household[];
  /** Items the person can see, so a line can be saved onto one already in My Stuff. */
  items: ItemRef[];
  personId: string;
  hasAiKey: boolean;
}) {
  const router = useRouter();
  const now = useNow();
  const reading = suggestions.some((s) => now && suggestionState(s, now).status === "reading");

  // While a file is being read, look again every few seconds.
  useEffect(() => {
    if (!reading) return;
    const timer = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(timer);
  }, [reading, router]);

  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-[2.4rem] leading-tight font-semibold">To review</h1>
        <p className="text-muted">What AI found in your files. Nothing is saved until you approve it.</p>
      </header>
      {suggestions.length === 0 ? (
        <div className="rounded-[24px] border border-dashed border-line-strong px-5 py-10 text-center">
          <p className="font-semibold">Nothing to review</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
            {hasAiKey
              ? "Take a photo of a bill, warranty card, service receipt or policy with the camera button at the top, and AI will suggest what to set up."
              : "Add an AI key in Settings, then take a photo of a bill with the camera button: AI will suggest what to set up."}
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {suggestions.map((s) => (
            // A new key once the AI has answered, so the card starts from its fresh lines.
            <SuggestionCard key={`${s.id}:${s.status}:${s.updatedAt}`} suggestion={s} households={households} items={items} personId={personId} now={now} />
          ))}
        </ul>
      )}
    </>
  );
}

function SuggestionCard({
  suggestion: s,
  households,
  items,
  personId,
  now,
}: {
  suggestion: SuggestionView;
  households: Household[];
  items: ItemRef[];
  personId: string;
  now: Date | null;
}) {
  const toast = useToast();
  const ids = useId();
  const [lines, setLines] = useState<SuggestionLine[]>(s.lines ?? []);
  const [householdId, setHouseholdId] = useState(households.some((h) => h.id === s.householdId) ? s.householdId : (households[0]?.id ?? ""));
  const [editing, setEditing] = useState<LineKey | null>(null);
  const [problem, setProblem] = useState<{ message: string; line?: string } | null>(null);
  const [byHand, setByHand] = useState(false);
  const [pending, startTransition] = useTransition();

  const state = now ? suggestionState(s, now) : { status: s.status, problem: null };
  const ai = s.provider ? providerLabel(s.provider) : "AI";
  const fileName = s.document?.fileName ?? "File";
  const title = state.status === "ready" ? suggestionTitle(s.documentKind, s.seller, fileName) : fileName;
  const householdItems = items.filter((i) => i.householdId === householdId);
  const language = s.language && !/^english$/i.test(s.language) ? `, from ${s.language}` : "";

  function update(key: LineKey, patch: Partial<SuggestionLine>) {
    setLines((all) => {
      const before = all.find((l) => l.key === key);
      return all.map((l) => {
        if (l.key === key) return { ...l, ...patch } as SuggestionLine;
        // Renaming the Item, or changing its warranty date, carries over to its Reminders
        // while they still say what the AI first proposed.
        if (before?.key === "item" && l.key === "warranty") {
          const p = patch as Partial<typeof before>;
          return {
            ...l,
            title: p.name !== undefined && l.title === `${before.name} warranty ends` ? `${p.name} warranty ends` : l.title,
            dueDate: p.warrantyUntil !== undefined && l.dueDate === before.warrantyUntil ? p.warrantyUntil : l.dueDate,
          };
        }
        if (before?.key === "item" && l.key === "renewal") {
          const p = patch as Partial<typeof before>;
          return p.warrantyUntil !== undefined && l.dueDate === before.warrantyUntil ? { ...l, dueDate: p.warrantyUntil } : l;
        }
        if (before?.key === "item" && l.key === "service") {
          const p = patch as Partial<typeof before>;
          return p.name !== undefined && l.title === `${before.name} service` ? { ...l, title: `${p.name} service` } : l;
        }
        return l;
      });
    });
  }

  // An Item from one Household can't take things saved to another.
  function pickHousehold(id: string) {
    setHouseholdId(id);
    setLines((all) => all.map((l) => (l.key === "item" && l.existingId && !items.some((i) => i.id === l.existingId && i.householdId === id) ? { ...l, existingId: null } : l)));
  }

  function approve() {
    setProblem(null);
    startTransition(async () => {
      const result = await approveSuggestion(s.id, householdId, lines);
      if (!result.ok) {
        setProblem(result);
        if (result.line) setEditing(result.line as LineKey);
      } else toast(result.message ?? "Saved");
    });
  }

  function dismiss() {
    startTransition(async () => {
      const result = await dismissSuggestion(s.id);
      if (!result.ok) setProblem(result);
      else toast("Dismissed");
    });
  }

  function retry() {
    setProblem(null);
    startTransition(async () => {
      const result = await retryReading(s.id);
      if (!result.ok) setProblem(result);
    });
  }

  let body: ReactNode;
  if (state.status === "reading") {
    body = (
      <div className="flex flex-col gap-3" aria-live="polite">
        <p className="flex items-center gap-2 font-semibold">
          <span aria-hidden="true" className="size-4 rounded-full border-2 border-accent border-t-transparent motion-safe:animate-spin" />
          Reading it{s.provider ? ` with ${ai}` : ""}…
        </p>
        <div aria-hidden="true" className="flex flex-col gap-2">
          <div className="h-12 rounded-2xl bg-line/60 motion-safe:animate-pulse" />
          <div className="h-12 rounded-2xl bg-line/60 motion-safe:animate-pulse" />
        </div>
        <p className="text-sm text-muted">This usually takes under a minute. You can leave this page: it’ll wait here.</p>
        <div>
          <Button type="button" variant="quiet" label="Dismiss" onClick={dismiss} busy={pending} />
        </div>
      </div>
    );
  } else if (state.status === "failed" || lines.length === 0) {
    const message = state.status === "failed" && state.problem ? readProblemMessage(state.problem, s.provider) : nothingFoundMessage(s.documentKind);
    body = (
      <div className="flex flex-col gap-3">
        <p role="status" className="rounded-2xl bg-(--pill-amber-bg) px-4 py-3 text-[15px] text-(--pill-amber-ink)">
          {message}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" label="Fill it in by hand" onClick={() => setByHand(true)} />
          {state.problem && RETRYABLE.has(state.problem) ? <Button type="button" variant="quiet" label="Try again" onClick={retry} busy={pending} /> : null}
          {state.problem === "bad_key" || state.problem === "no_key" ? <ButtonLink href="/settings#ai-settings" variant="quiet" label="Open Settings" arrow={false} /> : null}
          <Button type="button" variant="quiet" label="Dismiss" onClick={dismiss} disabled={pending} />
        </div>
      </div>
    );
  } else {
    body = (
      <div className="flex flex-col gap-3">
        <ul className="flex flex-col gap-2" aria-label="What to add">
          {lines.map((line) => (
            <LineRow
              key={line.key}
              line={line}
              today={now ? isoToday(now) : ""}
              items={householdItems}
              editing={editing === line.key}
              problem={problem?.line === line.key ? problem.message : null}
              onToggle={(ticked) => update(line.key, { ticked })}
              onEdit={() => setEditing(editing === line.key ? null : line.key)}
              onChange={(patch) => update(line.key, patch)}
            />
          ))}
        </ul>
        {households.length > 1 ? (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor={`${ids}-household`} className="text-sm font-semibold">
              Save to
            </label>
            <select id={`${ids}-household`} className={`${fieldClass} h-10 w-auto appearance-auto py-0 text-[15px]`} value={householdId} onChange={(e) => pickHousehold(e.target.value)}>
              {households.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        {problem && !problem.line ? (
          <p role="alert" className="text-sm text-danger">
            {problem.message}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" label="Approve" onClick={approve} busy={pending} busyLabel="Saving…" disabled={!lines.some((l) => l.ticked)} />
          <Button type="button" variant="quiet" label="Dismiss" onClick={dismiss} disabled={pending} />
        </div>
      </div>
    );
  }

  return (
    <li>
      <article
        aria-labelledby={`${ids}-title`}
        className="grid gap-4 rounded-[24px] border border-line bg-tile p-4 shadow-[0_1px_2px_rgb(26_43_35/0.05)] sm:grid-cols-[168px_minmax(0,1fr)] sm:p-5"
      >
        <Preview document={s.document} />
        <div className="flex min-w-0 flex-col gap-3">
          <div>
            <h2 id={`${ids}-title`} className="line-clamp-2 font-display text-[1.5rem] leading-tight font-semibold break-words">
              {title}
            </h2>
            <p className="text-sm text-muted">
              {state.status === "ready"
                ? `Read by ${ai}${language}. Untick or edit anything before approving.`
                : state.status === "reading"
                  ? fileName
                  : `Couldn’t be read${s.provider ? ` by ${ai}` : ""}`}
            </p>
          </div>
          {body}
        </div>
      </article>
      {byHand ? (
        <ItemEditor
          item={null}
          households={households}
          personId={personId}
          defaultHouseholdId={householdId}
          initial={{ name: fileName.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").slice(0, 100) }}
          onClose={() => setByHand(false)}
          onSaved={(message, itemId) => {
            setByHand(false);
            startTransition(async () => {
              // The Item is saved; the bill goes with it.
              if (itemId) await fileByHand(s.id, itemId);
              toast(message);
            });
          }}
        />
      ) : null}
    </li>
  );
}

function isoToday(now: Date): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

const NUMBERED_KINDS = new Set(["vehicle", "id_document", "insurance", "subscription"]);

function LineRow({
  line,
  today,
  items,
  editing,
  problem,
  onToggle,
  onEdit,
  onChange,
}: {
  line: SuggestionLine;
  today: string;
  /** The chosen Household's Items. */
  items: ItemRef[];
  editing: boolean;
  problem: string | null;
  onToggle: (ticked: boolean) => void;
  onEdit: () => void;
  onChange: (patch: Partial<SuggestionLine>) => void;
}) {
  const ids = useId();
  const existing = line.key === "item" && line.existingId ? items.find((i) => i.id === line.existingId) : undefined;
  const { label, headline, detail, note } = describeLine(existing ? line : line.key === "item" ? { ...line, existingId: null } : line, today, existing?.name);
  return (
    <li className={`rounded-2xl border transition-colors ${line.ticked ? "border-line-strong bg-surface" : "border-line bg-transparent"}`}>
      <div className="flex items-start gap-3 p-3">
        <input
          id={`${ids}-tick`}
          type="checkbox"
          checked={line.ticked}
          onChange={(e) => onToggle(e.target.checked)}
          aria-describedby={`${ids}-detail`}
          className="mt-1 size-5 shrink-0 accent-(--accent)"
        />
        <label htmlFor={`${ids}-tick`} className={`min-w-0 flex-1 cursor-pointer ${line.ticked ? "" : "opacity-60"}`}>
          <span className="block text-[11px] font-bold tracking-wider text-muted uppercase">{label}</span>
          <span className="block font-semibold break-words">{headline}</span>
          <span id={`${ids}-detail`} className="block text-sm text-muted">
            {detail}
          </span>
          {note ? <span className="mt-1 block text-sm text-(--pill-amber-ink)">{note}</span> : null}
        </label>
        <button
          type="button"
          onClick={onEdit}
          aria-expanded={editing}
          aria-label={`${editing ? "Done editing" : "Edit"}: ${headline}`}
          className="shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold text-accent hover:bg-sage"
        >
          {editing ? "Done" : "Edit"}
        </button>
      </div>
      {editing ? (
        <div className="grid grid-cols-2 gap-3 border-t border-line px-3 pt-3 pb-4">
          {line.key === "item" ? (
            <>
              {items.length ? (
                <Field id={`${ids}-which`} label="Which Item" wide>
                  <select id={`${ids}-which`} className={`${fieldClass} appearance-auto`} value={existing ? existing.id : ""} onChange={(e) => onChange({ existingId: e.target.value || null })}>
                    <option value="">A new Item: {line.name || "unnamed"}</option>
                    {items.map((i) => (
                      <option key={i.id} value={i.id}>
                        Already in My Stuff: {i.name}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : null}
              {existing ? null : (
                <>
                  <Field id={`${ids}-name`} label="Name" wide>
                    <input id={`${ids}-name`} className={fieldClass} value={line.name} maxLength={100} onChange={(e) => onChange({ name: e.target.value })} />
                  </Field>
                  <Field id={`${ids}-kind`} label="Kind" wide>
                    <select id={`${ids}-kind`} className={`${fieldClass} appearance-auto`} value={line.kind} onChange={(e) => isItemKind(e.target.value) && onChange({ kind: e.target.value })}>
                      {ITEM_KINDS.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field id={`${ids}-brand`} label={line.kind === "insurance" ? "Insurer" : "Brand"}>
                    <input id={`${ids}-brand`} className={fieldClass} value={line.brand} maxLength={80} onChange={(e) => onChange({ brand: e.target.value })} />
                  </Field>
                  <Field id={`${ids}-model`} label="Model">
                    <input id={`${ids}-model`} className={fieldClass} value={line.model} maxLength={80} onChange={(e) => onChange({ model: e.target.value })} />
                  </Field>
                  <Field id={`${ids}-bought`} label="Bought on">
                    <input id={`${ids}-bought`} type="date" className={fieldClass} value={line.purchaseDate} onChange={(e) => onChange({ purchaseDate: e.target.value })} />
                  </Field>
                </>
              )}
              <Field id={`${ids}-until`} label={line.kind === "insurance" || line.kind === "subscription" ? "Renews or ends on" : "Warranty until"}>
                <input id={`${ids}-until`} type="date" className={fieldClass} value={line.warrantyUntil} onChange={(e) => onChange({ warrantyUntil: e.target.value })} />
              </Field>
              {!existing && NUMBERED_KINDS.has(line.kind) ? (
                <Field id={`${ids}-number`} label={line.kind === "vehicle" ? "Registration number" : line.kind === "id_document" ? "Document number" : "Policy or account number"} wide>
                  <input id={`${ids}-number`} className={fieldClass} value={line.policyNumber} maxLength={80} onChange={(e) => onChange({ policyNumber: e.target.value })} />
                </Field>
              ) : null}
            </>
          ) : (
            <>
              <Field id={`${ids}-title`} label="Name" wide>
                <input id={`${ids}-title`} className={fieldClass} value={line.title} maxLength={140} onChange={(e) => onChange({ title: e.target.value })} />
              </Field>
              {line.key === "service" && line.servicedOn ? (
                <Field id={`${ids}-done`} label="Serviced on">
                  <input id={`${ids}-done`} type="date" className={fieldClass} value={line.servicedOn} max={today || undefined} onChange={(e) => onChange({ servicedOn: e.target.value })} />
                </Field>
              ) : null}
              <Field
                id={`${ids}-due`}
                label={line.key === "warranty" ? "Warranty ends" : line.key === "bill" ? "Due on" : line.key === "renewal" ? "Renews on" : line.servicedOn ? "Next service" : "First service"}
              >
                <input id={`${ids}-due`} type="date" className={fieldClass} value={line.dueDate} onChange={(e) => onChange({ dueDate: e.target.value })} />
              </Field>
              {line.key === "service" ? (
                <Field id={`${ids}-every`} label="Every (months)">
                  <input
                    id={`${ids}-every`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={60}
                    className={fieldClass}
                    value={Number.isFinite(line.everyMonths) ? line.everyMonths : ""}
                    onChange={(e) => onChange({ everyMonths: e.target.value === "" ? Number.NaN : Number(e.target.value) })}
                  />
                </Field>
              ) : null}
              {line.key === "bill" || line.key === "renewal" ? (
                <Field id={`${ids}-amount`} label="Amount">
                  <div className="relative">
                    <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-muted">
                      {currencySymbol(line.currency)}
                    </span>
                    <input id={`${ids}-amount`} inputMode="decimal" className={`${fieldClass} pl-9`} value={line.amount} onChange={(e) => onChange({ amount: e.target.value })} />
                  </div>
                </Field>
              ) : null}
            </>
          )}
          {problem ? (
            <p role="alert" className="col-span-2 text-sm text-danger">
              {problem}
            </p>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function Field({ id, label, wide = false, children }: { id: string; label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${wide ? "col-span-2" : ""}`}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children}
    </div>
  );
}

function Preview({ document: doc }: { document: SuggestionView["document"] }) {
  // Keep the first link: each refresh signs a new one, which would reload the photo.
  const [url] = useState(doc?.url ?? null);
  if (!doc || !url) {
    return <div aria-hidden="true" className="hidden h-40 rounded-2xl bg-sage sm:block" />;
  }
  const pdf = doc.mimeType === "application/pdf";
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label={`Open ${doc.fileName}`}
      className="group block self-start overflow-hidden rounded-2xl bg-sage ring-1 ring-line focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {pdf ? (
        <span className="flex h-32 flex-col items-center justify-center gap-2 text-accent sm:h-52">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-9" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round">
            <path d="M6 3h8l4 4v14H6z" />
            <path d="M14 3v4h4" />
          </svg>
          <span className="text-sm font-bold">PDF</span>
        </span>
      ) : (
        // Signed links from private storage: plain <img>, no image optimiser in between.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-36 w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02] sm:h-56" />
      )}
    </a>
  );
}
