"use client";

import { useId, useState } from "react";
import { icons } from "../icons";

const QUESTIONS = [
  {
    q: "Why invite-only?",
    a: "We’re starting with a small group of families to get every detail right before opening up.",
  },
  {
    q: "Do I need an AI key?",
    a: "No. Everything works by hand. Add a key from Claude, ChatGPT or Gemini to have your bills read for you. One person can share their key with the whole Household.",
  },
  {
    q: "What does the AI cost?",
    a: "Calendy doesn’t charge for AI. You use your own AI account, and your provider bills you for what you use.",
  },
  {
    q: "Is there an iPhone app?",
    a: "Not yet. Use the web app in your browser for now; Alerts arrive on your computer. An iPhone app is planned.",
  },
  {
    q: "Will you email me?",
    a: "Only to send your sign-in link. Every Alert is a notification on your phone or computer.",
  },
  {
    q: "Who in my family sees what?",
    a: "Everyone in your Household sees what’s Shared. Make anything Private and only you and the person it’s for can see it.",
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(null);
  const base = useId();
  return (
    <ul className="flex flex-col gap-2">
      {QUESTIONS.map((item, i) => {
        const isOpen = open === i;
        return (
          <li key={item.q} className="reveal rounded-2xl border border-line bg-surface transition-shadow hover:shadow-[0_12px_30px_-24px_rgb(23_54_42/0.6)]">
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`${base}-${i}`}
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[17px] font-bold text-ink"
              >
                {item.q}
                <icons.chevron
                  width={18}
                  height={18}
                  className={`shrink-0 text-muted transition-transform duration-300 ease-out-soft ${isOpen ? "rotate-180" : ""}`}
                />
              </button>
            </h3>
            <div
              id={`${base}-${i}`}
              role="region"
              className={`grid transition-[grid-template-rows] duration-400 ease-out-soft ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
            >
              <div className="overflow-hidden">
                <p className="px-5 pb-5 text-[16px] leading-[1.6] text-muted">{item.a}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
