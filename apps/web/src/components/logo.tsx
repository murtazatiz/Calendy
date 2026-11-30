import { LOGO } from "@calendy/core";

/**
 * Calendy's logo mark (D-095), drawn from the shared geometry in packages/core and coloured by
 * the theme's logo colours, so it follows light and dark mode. Decorative: pair it with the name.
 */
export function LogoMark({ className = "" }: { className?: string }) {
  const { box, page, header, holes, day, days, tick } = LOGO;
  return (
    <svg viewBox={`${box.x} ${box.y} ${box.size} ${box.size}`} aria-hidden="true" focusable="false" className={className}>
      <rect x={page.x} y={page.y} width={page.size} height={page.size} rx={page.radius} fill="var(--logo-page)" />
      <path d={header} fill="var(--logo-header)" />
      {holes.map((hole) => (
        <circle key={hole.cx} cx={hole.cx} cy={hole.cy} r={hole.r} fill="var(--logo-page)" />
      ))}
      {days.map((d) => (
        <rect key={`${d.x},${d.y}`} x={d.x} y={d.y} width={day.size} height={day.size} rx={day.radius} fill="var(--logo-day)" />
      ))}
      <polyline
        points={tick.points}
        fill="none"
        stroke="var(--logo-tick)"
        strokeWidth={tick.width}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
