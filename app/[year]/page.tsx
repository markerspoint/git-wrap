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
  if (!sp.u) return { title: `${year} on GitHub` };
  const q = new URLSearchParams({ u: sp.u, year, theme: sp.theme ?? "0", style: sp.style ?? "graph" });
  if (sp.mock) q.set("mock", "1");
  const title = `@${sp.u}'s ${year} on GitHub`;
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
        <h1 className="display">Your {year} on GitHub</h1>
        <p>Enter a username to play back {year}.</p>
        <UnwrapForm year={year} />
        <Link href="/">Back to {new Date().getFullYear()}</Link>
      </main>
    );
  }

  try {
    const stats = await getWrapped(sp.u, year, sp.mock === "1");
    return <Story stats={stats} initialTheme={getTheme(sp.theme).id} initialStyle={getStyle(sp.style)} mock={sp.mock === "1"} />;
  } catch (e) {
    const msg = e instanceof WrappedError ? e.message : "Couldn't reach GitHub. Try again in a minute.";
    return (
      <main className="center">
        <h1 className="display">Couldn&apos;t load @{sp.u}</h1>
        <p>{msg}</p>
        <UnwrapForm year={year} />
        <Link href={`/${year}?u=${encodeURIComponent(sp.u)}&mock=1`}>See this account with sample data</Link>
      </main>
    );
  }
}
