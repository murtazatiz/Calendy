import type { CSSProperties, ReactNode } from "react";

// The lively touches the owner liked in the template (D-089), done with CSS only, so they work
// without JavaScript, render on the server, and switch off for people who prefer less motion.
// Screen readers get the plain text; the per-letter spans are hidden from them.

type Delay = CSSProperties & { "--d"?: string; "--i"?: number };

/** Letters rise into place one by one. Words wrap normally. Returns the delay after the last letter. */
export function RisingText({
  text,
  startMs = 0,
  stepMs = 28,
  className,
}: {
  text: string;
  startMs?: number;
  stepMs?: number;
  className?: string;
}) {
  let index = 0;
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((word, w, words) => (
          <span key={w}>
            <span className="rise-word">
              {[...word].map((char) => {
                const i = index++;
                return (
                  <span key={i} className="rise" style={{ "--d": `${startMs + i * stepMs}ms` } as Delay}>
                    {char}
                  </span>
                );
              })}
            </span>
            {w < words.length - 1 ? " " : null}
          </span>
        ))}
      </span>
    </span>
  );
}

/** Words fade up one by one. */
export function FadeWords({
  text,
  startMs = 0,
  stepMs = 36,
  className,
}: {
  text: string;
  startMs?: number;
  stepMs?: number;
  className?: string;
}) {
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((word, i, words) => (
          <span key={i}>
            <span className="fade-up inline-block" style={{ "--d": `${startMs + i * stepMs}ms` } as Delay}>
              {word}
            </span>
            {i < words.length - 1 ? " " : null}
          </span>
        ))}
      </span>
    </span>
  );
}

/** A label whose letters roll over when its parent (with class "group") is hovered or focused. */
export function RollingText({ text }: { text: string }) {
  const row = (kind: "now" | "next") => (
    <span aria-hidden="true" className={`roll-row roll-row--${kind}`}>
      {[...text].map((char, i) => (
        <span key={i} style={{ "--i": i } as Delay}>
          {char === " " ? " " : char}
        </span>
      ))}
    </span>
  );
  return (
    <span className="roll">
      <span className="sr-only">{text}</span>
      {row("now")}
      {row("next")}
    </span>
  );
}

/** Animates in after `delayMs`: "rise", "fade" (words), "slide" (cards) or "bubble" (small cards). */
export function Appear({
  as: Tag = "div",
  kind = "slide",
  delayMs = 0,
  className = "",
  children,
}: {
  as?: "div" | "li" | "span" | "section";
  kind?: "slide" | "bubble" | "fade";
  delayMs?: number;
  className?: string;
  children: ReactNode;
}) {
  const motion = { slide: "slide-in", bubble: "bubble-in", fade: "fade-up" }[kind];
  return (
    <Tag className={`${motion} ${className}`} style={{ "--d": `${delayMs}ms` } as Delay}>
      {children}
    </Tag>
  );
}

/** Rises gently into view while scrolling, in browsers that support scroll-driven animation. */
export function Reveal({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`reveal ${className}`}>{children}</div>;
}

/** The hand-drawn line under "remember.", drawing itself after the headline lands. */
export function Swoosh({ delayMs = 0, className = "" }: { delayMs?: number; className?: string }) {
  return (
    <svg viewBox="0 0 300 18" fill="none" aria-hidden="true" className={className} preserveAspectRatio="none">
      <path
        d="M3 12.5C58 6.2 121 4.6 182 6.1c38 .9 74 3 115 6.3"
        pathLength={1}
        stroke="currentColor"
        strokeWidth={2.6}
        strokeLinecap="round"
        className="draw"
        style={{ "--d": `${delayMs}ms` } as Delay}
      />
    </svg>
  );
}

/** A strip that keeps scrolling past; pauses on hover; sits still for reduced motion. */
export function Marquee({ items, className = "" }: { items: ReactNode[]; className?: string }) {
  const row = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center gap-8 pr-8">
      {items.map((item, i) => (
        <li key={i} className="shrink-0">
          {item}
        </li>
      ))}
    </ul>
  );
  return (
    <div className={`marquee overflow-hidden ${className}`}>
      <div className="marquee-track">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
