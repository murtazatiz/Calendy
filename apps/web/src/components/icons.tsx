import type { SVGProps } from "react";

// Simple line icons for the homepage, drawn on a 24px grid.

function Icon({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      width={18}
      height={18}
      {...props}
    >
      {children}
    </svg>
  );
}

export const icons = {
  bell: (p: SVGProps<SVGSVGElement>) => (
    <Icon {...p}>
      <path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9" />
      <path d="M10 20a2.2 2.2 0 0 0 4 0" />
    </Icon>
  ),
  pill: (p: SVGProps<SVGSVGElement>) => (
    <Icon {...p}>
      <rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-45 12 12)" />
      <path d="M9.2 9.2l5.6 5.6" />
    </Icon>
  ),
  clock: (p: SVGProps<SVGSVGElement>) => (
    <Icon {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </Icon>
  ),
  users: (p: SVGProps<SVGSVGElement>) => (
    <Icon {...p}>
      <circle cx="9" cy="8.5" r="3.2" />
      <path d="M3.5 19c.6-3 2.8-4.7 5.5-4.7s4.9 1.7 5.5 4.7" />
      <path d="M15.5 5.6a3.2 3.2 0 0 1 0 6M17.2 14.5c1.7.6 2.9 2.1 3.3 4.5" />
    </Icon>
  ),
  search: (p: SVGProps<SVGSVGElement>) => (
    <Icon {...p}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.2-4.2" />
    </Icon>
  ),
  wind: (p: SVGProps<SVGSVGElement>) => (
    <Icon {...p}>
      <path d="M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h7" />
    </Icon>
  ),
  car: (p: SVGProps<SVGSVGElement>) => (
    <Icon {...p}>
      <path d="M4 16v-3.5l1.8-4.6A2 2 0 0 1 7.7 6.6h8.6a2 2 0 0 1 1.9 1.3L20 12.5V16" />
      <path d="M3 16h18v2.5H3z" />
      <circle cx="7.5" cy="13" r=".6" />
      <circle cx="16.5" cy="13" r=".6" />
    </Icon>
  ),
  book: (p: SVGProps<SVGSVGElement>) => (
    <Icon {...p}>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5z" />
    </Icon>
  ),
  globe: (p: SVGProps<SVGSVGElement>) => (
    <Icon {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5S9.7 5.9 12 3.5" />
    </Icon>
  ),
  android: (p: SVGProps<SVGSVGElement>) => (
    <Icon {...p}>
      <path d="M5 16.5a7 7 0 0 1 14 0z" />
      <path d="M7.5 9.3L6 7M16.5 9.3L18 7" />
      <circle cx="9.5" cy="13.2" r=".7" fill="currentColor" />
      <circle cx="14.5" cy="13.2" r=".7" fill="currentColor" />
    </Icon>
  ),
  phone: (p: SVGProps<SVGSVGElement>) => (
    <Icon {...p}>
      <rect x="7" y="3" width="10" height="18" rx="2.2" />
      <path d="M11 18h2" />
    </Icon>
  ),
  lock: (p: SVGProps<SVGSVGElement>) => (
    <Icon {...p}>
      <rect x="5.5" y="10.5" width="13" height="9.5" rx="2" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </Icon>
  ),
  pencil: (p: SVGProps<SVGSVGElement>) => (
    <Icon {...p}>
      <path d="M15 5.5l3.5 3.5M5 19l1-4.5L16.3 4.2a1.6 1.6 0 0 1 2.3 0l1.2 1.2a1.6 1.6 0 0 1 0 2.3L9.5 18z" />
    </Icon>
  ),
  chevron: (p: SVGProps<SVGSVGElement>) => (
    <Icon {...p}>
      <path d="M6.5 9.5L12 15l5.5-5.5" />
    </Icon>
  ),
  menu: (p: SVGProps<SVGSVGElement>) => (
    <Icon {...p}>
      <path d="M4.5 8h15M4.5 16h15" />
    </Icon>
  ),
  close: (p: SVGProps<SVGSVGElement>) => (
    <Icon {...p}>
      <path d="M6 6l12 12M18 6L6 18" />
    </Icon>
  ),
  panel: (p: SVGProps<SVGSVGElement>) => (
    <Icon {...p}>
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <path d="M4 9h16" />
    </Icon>
  ),
  wifi: (p: SVGProps<SVGSVGElement>) => (
    <Icon {...p}>
      <path d="M4.5 10a11 11 0 0 1 15 0M7.5 13.2a6.5 6.5 0 0 1 9 0" />
      <circle cx="12" cy="16.8" r=".9" fill="currentColor" />
    </Icon>
  ),
};
