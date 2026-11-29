import "@fontsource-variable/dm-sans";
import "@fontsource-variable/dm-sans/wght-italic.css";
import "@fontsource-variable/newsreader/opsz.css";
import "@fontsource-variable/newsreader/opsz-italic.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { ThemeStyle } from "./theme-style";

export const metadata: Metadata = {
  title: { default: "Calendy", template: "%s · Calendy" },
  description: "One calm place for your family’s medicines, bills, chores and important papers.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F8F8EF" },
    { media: "(prefers-color-scheme: dark)", color: "#0F1A15" },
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
