import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Story from "@/components/Story";
import UnwrapForm from "@/components/UnwrapForm";
import { getWrapped, WrappedError } from "@/lib/github";
import { getStyle, getTheme } from "@/lib/themes";

type Props = {
  params: Promise<{ year: string }>;
  searchParams: Promise<{ u?: string; mock?: string; theme?: string; style?: string }>;
};

function parseYear(y: string) {
  const n = Number(y);
  const now = new Date().getFullYear();
  return Number.isInteger(n) && n >= 2008 && n <= now ? n : null;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { year } = await params;
  const sp = await searchParams;
  if (!sp.u) return { title: `Git Wrapped ${year}` };
  const q = new URLSearchParams({ u: sp.u, year, theme: sp.theme ?? "0", style: sp.style ?? "bento" });
  if (sp.mock) q.set("mock", "1");
  const title = `@${sp.u}'s ${year} on GitHub — Git Wrapped`;
  return {
    title,
    openGraph: { title, images: [`/og?${q}`] },
    twitter: { card: "summary_large_image", title, images: [`/og?${q}`] },
  };
}

export default async function YearPage({ params, searchParams }: Props) {
  const { year: y } = await params;
  const year = parseYear(y);
  if (!year) notFound();
  const sp = await searchParams;

  if (!sp.u) {
    return (
      <main className="center">
        <span className="pill">GitHub Wrapped {year}</span>
        <h1 style={{ fontSize: 48, letterSpacing: "-0.05em", margin: 0 }}>Unwrap {year}</h1>
        <UnwrapForm year={year} />
        <Link href="/" className="p" style={{ color: "var(--muted)" }}>← back home</Link>
      </main>
    );
  }

  try {
    const stats = await getWrapped(sp.u, year, sp.mock === "1");
    return <Story stats={stats} initialTheme={getTheme(sp.theme).id} initialStyle={getStyle(sp.style)} mock={sp.mock === "1"} />;
  } catch (e) {
    const msg = e instanceof WrappedError ? e.message : "Something went wrong talking to GitHub.";
    return (
      <main className="center">
        <h1 style={{ margin: 0, letterSpacing: "-0.04em" }}>Couldn&apos;t unwrap that 😕</h1>
        <p style={{ color: "var(--muted)", margin: 0 }}>{msg}</p>
        <UnwrapForm year={year} />
        <Link href={`/${year}?u=${encodeURIComponent(sp.u)}&mock=1`} style={{ color: "var(--muted)", fontSize: 14 }}>
          Try the demo version instead →
        </Link>
      </main>
    );
  }
}
