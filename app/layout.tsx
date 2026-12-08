import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Git Wrapped — your year on GitHub",
  description: "Enter a GitHub username and replay the year as a story: commits, streaks, languages, stars. Free, no sign-up.",
  openGraph: { title: "Git Wrapped", description: "Your year on GitHub, unwrapped." },
};

export const viewport: Viewport = { themeColor: "#0a0a0a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
