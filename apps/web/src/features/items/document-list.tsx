"use client";

import { useRef, useState, useTransition } from "react";
import { documentLink, removeDocument } from "./actions";
import type { DocumentInfo } from "./queries";
import { uploadDocument } from "./upload";

function size(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** An Item's or Reminder's Documents: open, download, remove, and add another (D-022). */
export function DocumentList({
  documents,
  personId,
  target,
  onChange,
}: {
  documents: DocumentInfo[];
  personId: string;
  target: { householdId: string; itemId?: string; reminderId?: string };
  /** Called after a file is added or removed, for lists that don't reload by themselves. */
  onChange?: () => void;
}) {
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  function open(id: string, download: boolean) {
    // Open the tab straight away (browsers block ones opened after a wait), then point it at the file.
    const tab = download ? null : window.open("about:blank", "_blank");
    startTransition(async () => {
      const link = await documentLink(id, download);
      if (!link.ok) {
        tab?.close();
        setProblem(link.message);
      } else if (tab) tab.location.href = link.url;
      else window.location.href = link.url;
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {documents.length === 0 ? (
        <p className="text-sm text-muted">No files yet. Add the bill, warranty card or policy, so it’s here when you need it.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-tile" aria-label="Documents">
          {documents.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-lg bg-sage text-[10px] font-bold text-accent uppercase">
                {d.mimeType === "application/pdf" ? "PDF" : "IMG"}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{d.fileName}</span>
                <span className="block text-sm text-muted">
                  {size(d.sizeBytes)} · {dateFormat.format(new Date(d.createdAt))}
                </span>
              </span>
              <span className="flex gap-1">
                <button type="button" disabled={pending} onClick={() => open(d.id, false)} className="rounded-full px-3 py-1.5 text-sm font-semibold text-accent hover:bg-sage">
                  Open
                </button>
                <button type="button" disabled={pending} onClick={() => open(d.id, true)} className="rounded-full px-3 py-1.5 text-sm font-semibold text-accent hover:bg-sage">
                  Download
                </button>
                {d.createdBy === personId ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => startTransition(async () => {
                      const result = await removeDocument(d.id);
                      if (!result.ok) setProblem(result.message);
                      else onChange?.();
                    })}
                    className="rounded-full px-3 py-1.5 text-sm font-semibold text-danger hover:bg-(--pill-red-bg)"
                    aria-label={`Remove ${d.fileName}`}
                  >
                    Remove
                  </button>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div>
        <input
          ref={input}
          type="file"
          accept="image/*,application/pdf"
          className="sr-only"
          aria-label="Add a file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setProblem(null);
            startTransition(async () => {
              const result = await uploadDocument(file, target);
              if (!result.ok) setProblem(result.message);
              else onChange?.();
            });
          }}
        />
        <button
          type="button"
          disabled={pending}
          onClick={() => input.current?.click()}
          className="rounded-full bg-sage px-4 py-2 text-sm font-semibold text-accent hover:bg-sage-deep disabled:opacity-60"
        >
          {pending ? "Working…" : "Attach a photo or file"}
        </button>
      </div>
      {problem ? (
        <p role="alert" className="text-sm text-danger">
          {problem}
        </p>
      ) : null}
    </div>
  );
}
