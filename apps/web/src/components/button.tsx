import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { RollingText } from "./motion";

type Variant = "primary" | "quiet" | "onForest";
type Size = "md" | "lg";

const base =
  "group inline-flex items-center justify-center gap-2.5 rounded-full font-semibold transition-[background-color,box-shadow,transform] duration-300 ease-out-soft disabled:opacity-60";
const variants: Record<Variant, string> = {
  primary:
    "bg-accent text-on-accent shadow-[0_6px_18px_-8px_rgb(32_80_61/0.55)] hover:bg-accent-hover hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-10px_rgb(32_80_61/0.6)] active:translate-y-0",
  quiet: "text-accent hover:bg-sage",
  onForest: "bg-on-forest text-forest-deep hover:-translate-y-0.5",
};
const sizes: Record<Size, string> = { md: "h-11 px-5 text-[15px]", lg: "h-[52px] px-6 text-base" };

export function Arrow() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="size-4 shrink-0 transition-transform duration-300 ease-out-soft group-hover:translate-x-1"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}

function Inner({ label, arrow, children }: { label: string; arrow: boolean; children?: ReactNode }) {
  return (
    <>
      {children}
      <RollingText text={label} />
      {arrow ? <Arrow /> : null}
    </>
  );
}

export function ButtonLink({
  href,
  label,
  variant = "primary",
  size = "md",
  arrow = true,
  className = "",
}: {
  href: string;
  label: string;
  variant?: Variant;
  size?: Size;
  arrow?: boolean;
  className?: string;
}) {
  return (
    <Link href={href} className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}>
      <Inner label={label} arrow={arrow} />
    </Link>
  );
}

export function Button({
  label,
  variant = "primary",
  size = "md",
  arrow = false,
  busyLabel,
  busy,
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  variant?: Variant;
  size?: Size;
  arrow?: boolean;
  busy?: boolean;
  busyLabel?: string;
}) {
  return (
    <button
      {...rest}
      disabled={busy || rest.disabled}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
    >
      <Inner label={busy && busyLabel ? busyLabel : label} arrow={arrow} />
    </button>
  );
}
