import type { ReactNode } from "react";
import { Reveal } from "../motion";

/** A full-width band with the page's centred column and side gutter. */
export function Section({
  id,
  className = "",
  innerClassName = "",
  children,
}: {
  id?: string;
  className?: string;
  innerClassName?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={`pr-[max(16px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))] sm:px-8 ${className}`}>
      <div className={`mx-auto w-full max-w-[1120px] ${innerClassName}`}>{children}</div>
    </section>
  );
}

/** Eyebrow, big serif heading and a short line under it. */
export function SectionIntro({
  eyebrow,
  title,
  lede,
  className = "",
  tone = "default",
}: {
  eyebrow: string;
  title: ReactNode;
  lede?: ReactNode;
  className?: string;
  tone?: "default" | "onForest";
}) {
  const onForest = tone === "onForest";
  return (
    <Reveal className={`flex max-w-[46rem] flex-col gap-4 ${className}`}>
      <p className={`eyebrow ${onForest ? "text-on-forest/75!" : ""}`}>{eyebrow}</p>
      <h2 className={`display text-[clamp(2.3rem,5vw,3.6rem)] ${onForest ? "text-on-forest" : "text-ink"}`}>{title}</h2>
      {lede ? <p className={`text-[18px] leading-[1.55] ${onForest ? "text-on-forest/80" : "text-muted"}`}>{lede}</p> : null}
    </Reveal>
  );
}
