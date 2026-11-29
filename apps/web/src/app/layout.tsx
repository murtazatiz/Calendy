import "@fontsource-variable/figtree";
import "@fontsource-variable/bricolage-grotesque";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { ThemeStyle } from "./theme-style";

export const metadata: Metadata = {
  title: { default: "Calendy", template: "%s · Calendy" },
  description: "Everything your family needs to do or remember, in one place.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ECEEF3" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0E14" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <ThemeStyle />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
