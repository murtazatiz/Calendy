import type { PersonColourId } from "@calendy/core";

/** A person's initial in their chosen colour (D-037). */
export function PersonBadge({
  name,
  colour,
  size = 32,
}: {
  name: string;
  colour: PersonColourId;
  size?: number;
}) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <span
      aria-hidden="true"
      className="inline-grid shrink-0 place-items-center rounded-full font-bold text-on-person"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: `var(--person-${colour})`,
      }}
    >
      {initial}
    </span>
  );
}
