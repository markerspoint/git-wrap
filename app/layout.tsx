import type { Metadata, Viewport } from "next";
import "@fontsource-variable/mona-sans/wdth.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "git wrapped",
  description: "See a GitHub account's year: contributions, streaks, busiest month and languages, then save it as an image.",
  openGraph: { title: "git wrapped", description: "A year of GitHub contributions, played back." },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
