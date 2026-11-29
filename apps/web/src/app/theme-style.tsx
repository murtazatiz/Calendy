import { colours, PERSON_COLOURS } from "@calendy/core";

// Turns the shared design colours (packages/core) into CSS variables for both themes,
// so the web app and the Android app draw from one source of truth.
const kebab = (key: string) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function declarations(scheme: "light" | "dark"): string {
  const ui = Object.entries(colours[scheme]).map(([key, value]) => `--${kebab(key)}:${value}`);
  const people = PERSON_COLOURS.map((c) => `--person-${c.id}:${c[scheme]}`);
  return [...ui, ...people, `color-scheme:${scheme}`].join(";");
}

const css =
  `:root{${declarations("light")}}` +
  `@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){${declarations("dark")}}}` +
  `:root[data-theme="dark"]{${declarations("dark")}}`;

export function ThemeStyle() {
  return <style dangerouslySetInnerHTML={{ __html: css }} />;
}
