import Link from "next/link";

export function Wordmark({ href = "/", className = "" }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={`font-display text-[28px] leading-none font-medium tracking-[-0.045em] text-ink ${className}`}
    >
      Calendy
    </Link>
  );
}
