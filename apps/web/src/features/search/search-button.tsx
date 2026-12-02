"use client";

import { category, isCategory, SEARCH_GROUPS, searchTerms, shortDate, snippetParts } from "@calendy/core";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { fieldClass } from "@/components/auth-shell";
import { useFilter } from "@/features/views/view-kit";
import { type SearchResult, search, searchHouseholds } from "./actions";

// Search (issue #25, D-086): a button at the top of every screen ("/" opens it on a keyboard).

export function SearchButton() {
  // Each opening has its own number; 0 means closed. A sheet's "closed" signal arrives a moment
  // after it disappears, so it only closes the sheet it came from, never a newer one.
  const [opening, setOpening] = useState(0);
  const count = useRef(0);
  const open = () => {
    if (document.querySelector('dialog[open][aria-label="Search"]')) return;
    setOpening(++count.current);
  };
  const button = useRef<HTMLButtonElement>(null);

  // "/" opens search, unless the person is typing somewhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.isContentEditable || /^(input|textarea|select)$/i.test(target.tagName));
      // Next.js keeps the page just left alive but hidden: only the visible page's button answers.
      const showing = button.current?.checkVisibility?.() ?? button.current?.offsetParent != null;
      if (e.key === "/" && showing && !typing && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        open();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={open}
        aria-label="Search"
        title="Search (/)"
        className="grid size-9 place-items-center rounded-full text-accent ring-1 ring-line hover:bg-sage"
      >
        <svg viewBox="0 0 20 20" aria-hidden="true" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round">
          <circle cx="8.75" cy="8.75" r="5.25" />
          <path d="m12.75 12.75 4 4" />
        </svg>
      </button>
      {opening ? <SearchSheet key={opening} onClose={() => setOpening((current) => (current === opening ? 0 : current))} /> : null}
    </>
  );
}

const NO_HOUSEHOLDS: string[] = [];

function SearchSheet({ onClose }: { onClose: () => void }) {
  const ids = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [households, setHouseholds] = useState<{ id: string; name: string }[] | null>(null);
  const householdIds = useMemo(() => households?.map((h) => h.id) ?? NO_HOUSEHOLDS, [households]);
  const [filter] = useFilter(householdIds);
  const [everywhere, setEverywhere] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ key: string; found: SearchResult[] } | null>(null);
  const [searching, setSearching] = useState(false);
  const latest = useRef(0);

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    let live = true;
    searchHouseholds().then((h) => live && setHouseholds(h));
    return () => {
      live = false;
    };
  }, []);

  // Follows the Household filter and Just mine (D-086), unless asked to search everything.
  const narrowed = !everywhere && households !== null && (filter.household !== "all" || filter.mine);
  const householdId = narrowed && filter.household !== "all" ? filter.household : null;
  const mine = narrowed && filter.mine;
  const scopeName = households?.find((h) => h.id === householdId)?.name;
  const enough = searchTerms(query).length > 0;
  const key = `${query}|${householdId}|${mine}`;

  useEffect(() => {
    if (!enough || households === null) return;
    const ask = ++latest.current;
    const timer = setTimeout(async () => {
      setSearching(true);
      const found = await search(query, householdId, mine);
      // Only the newest search's answer is shown, whatever order they come back in.
      if (ask === latest.current) {
        setResults({ key, found });
        setSearching(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [query, householdId, mine, enough, households, key]);

  const shown = enough && results ? results.found : null;
  // Results for an earlier search stay on screen, faded, until the new ones arrive.
  const stale = results !== null && results.key !== key;
  const close = () => dialog.current?.close();

  return (
    <dialog
      ref={dialog}
      aria-label="Search"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && close()}
      className="sheet mx-0 mt-0 mb-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-b-[28px] bg-surface p-0 text-ink sm:m-auto sm:mt-[10vh] sm:max-w-xl sm:rounded-[28px]"
    >
      <div className="sticky top-0 z-10 flex flex-col gap-3 border-b border-line bg-surface px-5 pt-5 pb-4 sm:px-6">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <svg viewBox="0 0 20 20" aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round">
              <circle cx="8.75" cy="8.75" r="5.25" />
              <path d="m12.75 12.75 4 4" />
            </svg>
            <input
              id={`${ids}-q`}
              type="search"
              autoFocus
              autoComplete="off"
              enterKeyHint="search"
              aria-label="Search Calendy"
              placeholder="Search Reminders, My Stuff and bills"
              className={`${fieldClass} pl-11`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button type="button" onClick={close} className="rounded-full px-3 py-2 text-sm font-semibold text-accent hover:bg-sage">
            Close
          </button>
        </div>
        {narrowed ? (
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
            <span>
              Searching {scopeName ?? "all Households"}
              {mine ? ", just mine" : ""}
            </span>
            <button type="button" onClick={() => setEverywhere(true)} className="font-semibold text-accent underline-offset-4 hover:underline">
              Search all Households
            </button>
          </p>
        ) : null}
      </div>

      <div
        className={`flex flex-col gap-5 px-5 pt-4 pb-6 transition-opacity sm:px-6 ${stale ? "opacity-50" : ""}`}
        aria-live="polite"
        aria-busy={searching || stale}
        data-stale={stale ? "" : undefined}
      >
        {!enough ? (
          <p className="text-sm text-muted">Type a word or part of one, such as a shop, a brand or a medicine. “daik” finds Daikin.</p>
        ) : shown === null ? (
          <p className="text-sm text-muted">Searching…</p>
        ) : shown.length === 0 ? (
          <p className="text-sm text-muted">
            Nothing found for “{query.trim()}”{narrowed ? ` in ${scopeName ?? "what you’re filtering"}` : ""}.
          </p>
        ) : (
          SEARCH_GROUPS.map(({ kind, label }) => {
            const group = shown.filter((r) => r.kind === kind);
            if (!group.length) return null;
            return (
              <section key={kind} aria-labelledby={`${ids}-${kind}`}>
                <h2 id={`${ids}-${kind}`} className="mb-2 flex items-center gap-2 text-sm font-bold text-muted">
                  {label}
                  <span className="rounded-full bg-line px-2 py-px text-xs">{group.length}</span>
                </h2>
                <ul className="flex flex-col gap-1.5">
                  {group.map((r) => (
                    <li key={`${r.kind}-${r.id}`}>
                      <Link href={r.href} onClick={close} className="block rounded-xl border border-line bg-tile px-4 py-3 hover:border-accent focus-visible:outline-3 focus-visible:outline-accent">
                        <span className="block font-semibold break-words">{r.title}</span>
                        <span className="block text-[13px] text-muted">{describe(r, households)}</span>
                        {r.snippet ? (
                          <span className="mt-1 block text-[13px] text-ink/80">
                            {snippetParts(r.snippet).map((p, i) =>
                              p.hit ? (
                                <mark key={i} className="rounded bg-(--pill-amber-bg) px-0.5 text-ink">
                                  {p.text}
                                </mark>
                              ) : (
                                <span key={i}>{p.text}</span>
                              ),
                            )}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        )}
      </div>
    </dialog>
  );
}

function describe(r: SearchResult, households: { id: string; name: string }[] | null): string {
  const where = households && households.length > 1 ? households.find((h) => h.id === r.householdId)?.name : null;
  const what =
    r.kind === "reminder"
      ? [r.detail && isCategory(r.detail) ? category(r.detail).label : null, r.dueDate ? shortDate(r.dueDate) : null]
      : r.kind === "item"
        ? [r.detail || null, r.dueDate ? `warranty until ${shortDate(r.dueDate)}` : null]
        : [r.detail ? `File with ${r.detail}` : "File"];
  return [...what, where].filter(Boolean).join(" · ");
}
