"use client";

import { useState } from "react";
import { ButtonLink } from "../button";
import { icons } from "../icons";
import { RollingText } from "../motion";
import { Wordmark } from "../wordmark";

const LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#families", label: "Families" },
  { href: "#privacy", label: "Privacy" },
  { href: "#faq", label: "FAQ" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="mx-auto w-full max-w-[1120px]">
      <div className="slide-in flex items-center justify-between gap-4 rounded-2xl border border-line/80 bg-surface/85 py-2.5 pr-2.5 pl-5 shadow-[0_8px_30px_-18px_rgb(26_43_35/0.35)] backdrop-blur-md">
        <Wordmark />
        <nav aria-label="Sections" className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => (
            <a key={link.href} href={link.href} className="group rounded-full px-3.5 py-2 text-[15px] font-semibold text-ink hover:text-accent">
              <RollingText text={link.label} />
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ButtonLink href="/sign-in" label="Sign in" />
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="grid size-11 place-items-center rounded-full border border-line bg-surface text-ink md:hidden"
          >
            {open ? <icons.close /> : <icons.menu />}
          </button>
        </div>
      </div>
      {open ? (
        <nav
          id="mobile-menu"
          aria-label="Sections"
          className="bubble-in mt-2 flex flex-col rounded-2xl border border-line bg-surface p-2 shadow-[0_16px_40px_-20px_rgb(26_43_35/0.4)] md:hidden"
        >
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="rounded-xl px-4 py-3 text-lg font-semibold text-ink hover:bg-sage"
            >
              {link.label}
            </a>
          ))}
        </nav>
      ) : null}
    </header>
  );
}
