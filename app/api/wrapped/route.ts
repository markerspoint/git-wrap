import { NextResponse } from "next/server";
import { getWrapped, WrappedError } from "@/lib/github";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const u = sp.get("u") ?? "";
  const year = Number(sp.get("year")) || new Date().getFullYear();
  try {
    const stats = await getWrapped(u, year, sp.get("mock") === "1");
    return NextResponse.json(stats, { headers: { "Cache-Control": "public, s-maxage=3600" } });
  } catch (e) {
    const status = e instanceof WrappedError ? e.status : 500;
    return NextResponse.json({ error: (e as Error).message }, { status });
  }
}
