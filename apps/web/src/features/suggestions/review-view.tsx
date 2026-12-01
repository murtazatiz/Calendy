"use client";

import {
  currencySymbol,
  DOSE_TIMES_MAX,
  describeLine,
  isItemKind,
  ITEM_KINDS,
  LINK_PROBLEMS,
  type ItemRef,
  lineId,
  matchPatient,
  nothingFoundMessage,
  providerLabel,
  readProblemMessage,
  RETRYABLE,
  shownName,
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
import { UploadSheet } from "@/features/items/upload-button";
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
  const [editing, setEditing] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ message: string; line?: string } | null>(null);
  const [byHand, setByHand] = useState(false);
  const [screenshot, setScreenshot] = useState(false);
  const [pending, startTransition] = useTransition();

  const state = now ? suggestionState(s, now) : { status: s.status, problem: null };
  const ai = s.provider ? providerLabel(s.provider) : "AI";
  const site = s.sourceUrl ? hostOf(s.sourceUrl) : null;
  const fileName = s.document?.fileName ?? site ?? "File";
  const title = state.status === "ready" ? suggestionTitle(s.documentKind, s.seller, fileName) : fileName;
  const householdItems = items.filter((i) => i.householdId === householdId);
  // Medicines are for someone (issue #23): whoever's name is on the prescription, if they're a
  // Member, otherwise the person approving.
  const members = households.find((h) => h.id === householdId)?.members ?? [];
  const forWhomIn = (id: string) => {
    const people = households.find((h) => h.id === id)?.members ?? [];
    return matchPatient(s.patientName, people) ?? personId;
  };
  const [assigneeId, setAssigneeId] = useState(() => forWhomIn(householdId));
  const medicines = lines.some((l) => l.key === "medicine");
  const language = s.language && !/^english$/i.test(s.language) ? `, from ${s.language}` : "";

  function update(id: string, patch: Partial<SuggestionLine>) {
    setLines((all) => {
      const before = all.find((l) => lineId(l) === id);
      return all.map((l) => {
        if (lineId(l) === id) return { ...l, ...patch } as SuggestionLine;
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
    if (!households.find((h) => h.id === id)?.members.some((m) => m.id === assigneeId)) setAssigneeId(forWhomIn(id));
    setLines((all) => all.map((l) => (l.key === "item" && l.existingId && !items.some((i) => i.id === l.existingId && i.householdId === id) ? { ...l, existingId: null } : l)));
  }

  function approve() {
    setProblem(null);
    startTransition(async () => {
      const result = await approveSuggestion(s.id, householdId, lines, medicines ? assigneeId : null);
      if (!result.ok) {
        setProblem(result);
        if (result.line) setEditing(result.line);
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
    const message = state.status === "failed" && state.problem ? readProblemMessage(state.problem, s.provider) : nothingFoundMessage(s.documentKind, Boolean(s.sourceUrl));
    const needsScreenshot = Boolean(s.sourceUrl) && state.problem !== null && LINK_PROBLEMS.has(state.problem);
    body = (
      <div className="flex flex-col gap-3">
        <p role="status" className="rounded-2xl bg-(--pill-amber-bg) px-4 py-3 text-[15px] text-(--pill-amber-ink)">
          {message}
        </p>
        <div className="flex flex-wrap gap-2">
          {needsScreenshot ? (
            <Button type="button" label="Add a screenshot or PDF" onClick={() => setScreenshot(true)} />
          ) : s.sourceUrl ? null : (
            <Button type="button" label="Fill it in by hand" onClick={() => setByHand(true)} />
          )}
          {state.problem && RETRYABLE.has(state.problem) ? <Button type="button" variant="quiet" label="Try again" onClick={retry} busy={pending} /> : null}
          {state.problem === "bad_key" || state.problem === "no_key" ? <ButtonLink href="/settings#ai-settings" variant="quiet" label="Open Settings" arrow={false} /> : null}
          <Button type="button" variant="quiet" label="Dismiss" onClick={dismiss} disabled={pending} />
        </div>
      </div>
    );
  } else {
    body = (
      <div className="flex flex-col gap-3">
        {medicines ? (
          <p className="rounded-2xl bg-(--pill-amber-bg) px-4 py-3 text-[15px] text-(--pill-amber-ink)">
            A misread prescription could be harmful. Check each medicine, dose and time against the photo before approving.
          </p>
        ) : null}
        <ul className="flex flex-col gap-2" aria-label="What to add">
          {lines.map((line) => (
            <LineRow
              key={lineId(line)}
              line={line}
              today={now ? isoToday(now) : ""}
              items={householdItems}
              editing={editing === lineId(line)}
              problem={problem?.line === lineId(line) ? problem.message : null}
              onToggle={(ticked) => update(lineId(line), { ticked })}
              onEdit={() => setEditing(editing === lineId(line) ? null : lineId(line))}
              onChange={(patch) => update(lineId(line), patch)}
            />
          ))}
        </ul>
        {medicines && members.length > 1 ? (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor={`${ids}-assignee`} className="text-sm font-semibold">
              Who takes these?
            </label>
            <select id={`${ids}-assignee`} className={`${fieldClass} h-10 w-auto appearance-auto py-0 text-[15px]`} value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id === personId ? `Me (${shownName(m)})` : shownName(m)}
                </option>
              ))}
            </select>
          </div>
        ) : null}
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
        className={`grid gap-4 rounded-[24px] border border-line bg-tile p-4 shadow-[0_1px_2px_rgb(26_43_35/0.05)] sm:p-5 ${
          s.documentKind === "prescription" ? "sm:grid-cols-[240px_minmax(0,1fr)]" : "sm:grid-cols-[168px_minmax(0,1fr)]"
        }`}
      >
        {s.sourceUrl ? <LinkPreview url={s.sourceUrl} /> : <Preview document={s.document} tall={s.documentKind === "prescription"} />}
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
      {screenshot ? (
        <UploadSheet
          onClose={() => setScreenshot(false)}
          // The screenshot is read as a new Suggestion; this link's one is no longer needed.
          onStarted={() => void dismissSuggestion(s.id)}
        />
      ) : null}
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
    <li
      data-check={line.key === "medicine" && line.confidence !== "high" ? line.confidence : undefined}
      className={`rounded-2xl border transition-colors ${
        line.key === "medicine" && line.confidence === "low" && line.ticked
          ? "border-(--pill-amber-ink)/40 bg-(--pill-amber-bg)/40 ring-1 ring-(--pill-amber-ink)/30"
          : line.ticked
            ? "border-line-strong bg-surface"
            : "border-line bg-transparent"
      }`}
    >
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
          {note ? (
            <span className="mt-1 flex items-start gap-1.5 text-sm font-medium text-(--pill-amber-ink)">
              {line.key === "medicine" && line.confidence === "low" ? (
                <svg viewBox="0 0 16 16" aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" fill="currentColor">
                  <path d="M8 1.5 15 14H1L8 1.5Zm0 4.2a.8.8 0 0 0-.8.8v3.2a.8.8 0 0 0 1.6 0V6.5a.8.8 0 0 0-.8-.8Zm0 6.8a.9.9 0 1 0 0-1.8.9.9 0 0 0 0 1.8Z" />
                </svg>
              ) : null}
              {note}
            </span>
          ) : null}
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
          {line.key === "medicine" ? (
            <MedicineFields ids={ids} line={line} onChange={onChange} />
          ) : line.key === "item" ? (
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
                label={
                  line.key === "warranty"
                    ? "Warranty ends"
                    : line.key === "bill"
                      ? "Due on"
                      : line.key === "renewal"
                        ? "Renews on"
                        : line.key === "reminder"
                          ? "On"
                          : line.servicedOn
                            ? "Next service"
                            : "First service"
                }
              >
                <input id={`${ids}-due`} type="date" className={fieldClass} value={line.dueDate} onChange={(e) => onChange({ dueDate: e.target.value })} />
              </Field>
              {line.key === "reminder" ? (
                <>
                  <Field id={`${ids}-time`} label="At">
                    <input id={`${ids}-time`} type="time" className={fieldClass} value={line.dueTime} onChange={(e) => onChange({ dueTime: e.target.value })} />
                  </Field>
                  <Field id={`${ids}-notes`} label={line.category === "appointment" ? "Where" : "Notes"} wide>
                    <input id={`${ids}-notes`} className={fieldClass} value={line.notes} maxLength={300} onChange={(e) => onChange({ notes: e.target.value })} />
                  </Field>
                </>
              ) : null}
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

/** Editing one medicine from a prescription: the same details as the medicine form (issue #16). */
function MedicineFields({ ids, line, onChange }: { ids: string; line: Extract<SuggestionLine, { key: "medicine" }>; onChange: (patch: Partial<SuggestionLine>) => void }) {
  const setTime = (i: number, value: string) => onChange({ doseTimes: line.doseTimes.map((t, j) => (j === i ? value : t)) });
  return (
    <>
      <Field id={`${ids}-name`} label="Medicine" wide>
        <input id={`${ids}-name`} className={fieldClass} value={line.name} maxLength={140} onChange={(e) => onChange({ name: e.target.value })} />
      </Field>
      <Field id={`${ids}-dose`} label="Dose">
        <input id={`${ids}-dose`} className={fieldClass} value={line.dose} maxLength={80} placeholder="1 tablet" onChange={(e) => onChange({ dose: e.target.value })} />
      </Field>
      <Field id={`${ids}-often`} label="How often">
        <select id={`${ids}-often`} className={`${fieldClass} appearance-auto`} value={line.everyDays} onChange={(e) => onChange({ everyDays: Number(e.target.value) })}>
          {[...new Set([1, 2, 3, 7, line.everyDays])].map((n) => (
            <option key={n} value={n}>
              {n === 1 ? "Every day" : n === 7 ? "Once a week" : n === 2 ? "Every other day" : `Every ${n} days`}
            </option>
          ))}
        </select>
      </Field>
      <fieldset className="col-span-2 flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-semibold">Times</legend>
        <div className="flex flex-wrap gap-2">
          {line.doseTimes.map((t, i) => (
            <span key={i} className="flex items-center gap-1">
              <input
                type="time"
                aria-label={`Time ${i + 1}`}
                className={`${fieldClass.replace("w-full", "")} h-11 w-40 px-3`}
                value={t}
                onChange={(e) => setTime(i, e.target.value)}
              />
              {line.doseTimes.length > 1 ? (
                <button
                  type="button"
                  aria-label={`Remove time ${i + 1}`}
                  onClick={() => onChange({ doseTimes: line.doseTimes.filter((_, j) => j !== i) })}
                  className="grid size-8 place-items-center rounded-full text-muted hover:bg-sage hover:text-ink"
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
                    <path d="M4 4l8 8M12 4l-8 8" />
                  </svg>
                </button>
              ) : null}
            </span>
          ))}
          {line.doseTimes.length < DOSE_TIMES_MAX ? (
            <button type="button" onClick={() => onChange({ doseTimes: [...line.doseTimes, "14:00"] })} className="rounded-full px-3 py-2 text-sm font-semibold text-accent hover:bg-sage">
              Add a time
            </button>
          ) : null}
        </div>
      </fieldset>
      <Field id={`${ids}-start`} label="Starts on">
        <input id={`${ids}-start`} type="date" className={fieldClass} value={line.startDate} onChange={(e) => onChange({ startDate: e.target.value })} />
      </Field>
      <Field id={`${ids}-course`} label="For how many days">
        <input
          id={`${ids}-course`}
          type="number"
          inputMode="numeric"
          min={1}
          max={365}
          placeholder="No end"
          className={fieldClass}
          value={line.courseDays}
          onChange={(e) => onChange({ courseDays: e.target.value })}
        />
      </Field>
      <Field id={`${ids}-notes`} label="Notes" wide>
        <input id={`${ids}-notes`} className={fieldClass} value={line.notes} maxLength={300} onChange={(e) => onChange({ notes: e.target.value })} />
      </Field>
    </>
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

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** For a pasted link: where it's from, and a way to open it (issue #24). */
function LinkPreview({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={`Open ${hostOf(url)}`}
      className="flex flex-col justify-between gap-3 self-start rounded-2xl bg-sage p-4 text-accent ring-1 ring-line hover:ring-accent focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-40"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-7" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z" />
      </svg>
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold">{hostOf(url)}</span>
        <span className="text-sm font-semibold underline-offset-4 hover:underline">Open the page</span>
      </span>
    </a>
  );
}

/** The file beside the lines; taller for prescriptions, so each medicine can be checked against it. */
function Preview({ document: doc, tall = false }: { document: SuggestionView["document"]; tall?: boolean }) {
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
        <img
          src={url}
          alt=""
          className={`w-full object-top transition-transform duration-300 group-hover:scale-[1.02] ${tall ? "h-72 object-contain sm:h-96" : "h-36 object-cover sm:h-56"}`}
        />
      )}
    </a>
  );
}
