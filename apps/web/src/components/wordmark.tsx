import Link from "next/link";
import { LogoMark } from "./logo";

// The logo lockup (D-101): the mark stands on the word's baseline, a little taller than its
// capitals, as in docs/brand/calendy-lockup.svg.
export function Wordmark({ href = "/", className = "" }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={`inline-flex items-baseline font-display text-[28px] leading-none font-medium tracking-[-0.045em] text-ink ${className}`}
    >
      <LogoMark className="mr-[0.23em] size-[0.78em] shrink-0" />
      Calendy
    </Link>
  );
}
