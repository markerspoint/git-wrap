import { ImageResponse } from "next/og";
import { getWrapped, WrappedError } from "@/lib/github";
import { fmt, getStyle, getTheme, MONTHS_LONG, type Theme } from "@/lib/themes";
import type { WrappedStats } from "@/lib/types";

export const runtime = "nodejs";

const W = 1200;
const H = 630;

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const u = sp.get("u") ?? "";
  const year = Number(sp.get("year")) || new Date().getFullYear();
  const theme = getTheme(sp.get("theme"));
  const style = getStyle(sp.get("style"));

  let s: WrappedStats;
  try {
    s = await getWrapped(u, year, sp.get("mock") === "1");
  } catch (e) {
    const msg = e instanceof WrappedError ? e.message : "Couldn't load stats";
    return new ImageResponse(
      (
        <div style={{ width: W, height: H, display: "flex", alignItems: "center", justifyContent: "center", background: theme.bg, color: theme.text, fontSize: 40 }}>
          {msg}
        </div>
      ),
      { width: W, height: H },
    );
  }

  const body = style === "poster" ? <Poster s={s} t={theme} /> : style === "headline" ? <Headline s={s} t={theme} /> : <Bento s={s} t={theme} />;

  return new ImageResponse(body, {
    width: W,
    height: H,
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" },
  });
}

/* ---------- shared bits ---------- */

const frame = (t: Theme): React.CSSProperties => ({
  width: W,
  height: H,
  display: "flex",
  background: `radial-gradient(circle at 15% 0%, ${t.bg2}, ${t.bg} 70%)`,
  color: t.text,
  fontFamily: "sans-serif",
});

function Heat({ s, t, cell = 12, gap = 3 }: { s: WrappedStats; t: Theme; cell?: number; gap?: number }) {
  const offset = new Date(Date.UTC(s.year, 0, 1)).getUTCDay();
  const cells: (number | null)[] = [...Array(offset).fill(null), ...s.days.map((d) => d.count)];
  const max = Math.max(1, ...s.days.map((d) => d.count));
  const weeks: (number | null)[][] = [];
  for (let k = 0; k < cells.length; k += 7) weeks.push(cells.slice(k, k + 7));
  return (
    <div style={{ display: "flex", gap }}>
      {weeks.map((w, wi) => (
        <div key={wi} style={{ display: "flex", flexDirection: "column", gap }}>
          {w.map((c, ci) => (
            <div
              key={ci}
              style={{
                width: cell,
                height: cell,
                borderRadius: 2,
                background: c === null ? "transparent" : c === 0 ? hexA(t.text, 0.08) : hexA(t.accent, 0.25 + 0.75 * Math.sqrt(c / max)),
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a.toFixed(2)})`;
}

function Brand({ t }: { t: Theme }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 22, fontWeight: 700, color: t.muted }}>
      <div style={{ width: 20, height: 20, borderRadius: 5, background: t.accent }} />
      {"git wrapped"}
    </div>
  );
}

function Tile({ t, label, value, flex = 1, big = false }: { t: Theme; label: string; value: string; flex?: number; big?: boolean }) {
  return (
    <div style={{ flex, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 24, borderRadius: 24, background: hexA(t.text, 0.07) }}>
      <div style={{ display: "flex", fontSize: 20, color: t.muted }}>{label}</div>
      <div style={{ display: "flex", fontSize: big ? 64 : 46, fontWeight: 800, letterSpacing: -2, color: big ? t.accent : t.text }}>{value}</div>
    </div>
  );
}

/* ---------- styles ---------- */

function Bento({ s, t }: { s: WrappedStats; t: Theme }) {
  const lang = s.topLanguages[0];
  return (
    <div style={{ ...frame(t), padding: 36, gap: 16 }}>
      <div style={{ flex: 1.15, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 32, borderRadius: 28, background: hexA(t.text, 0.07) }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.avatarUrl} width={84} height={84} style={{ borderRadius: 22, border: `3px solid ${t.accent}` }} alt="" />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 34, fontWeight: 800 }}>{`@${s.login}`}</div>
            <div style={{ fontSize: 22, color: t.muted }}>{`GitHub Wrapped ${s.year}`}</div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 132, fontWeight: 900, letterSpacing: -6, color: t.accent, lineHeight: 1 }}>{fmt(s.totalContributions)}</div>
          <div style={{ fontSize: 30, color: t.text }}>contributions</div>
        </div>
        <Heat s={s} t={t} cell={7} gap={2} />
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ flex: 1, display: "flex", gap: 16 }}>
          <Tile t={t} label="Day streak" value={String(s.longestStreak)} big />
          <Tile t={t} label="Active days" value={fmt(s.activeDays)} />
        </div>
        <div style={{ flex: 1, display: "flex", gap: 16 }}>
          <Tile t={t} label="Best month" value={s.bestMonth ? MONTHS_LONG[s.bestMonth.month].slice(0, 3) : "—"} />
          <Tile t={t} label="Stars earned" value={fmt(s.stars)} />
        </div>
        <div style={{ flex: 0.8, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 24, borderRadius: 24, background: hexA(t.text, 0.07) }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 20, color: t.muted }}>
            <span>{lang ? `Top language · ${lang.name}` : "Languages"}</span>
            <span>{s.persona.title}</span>
          </div>
          <div style={{ display: "flex", height: 18, borderRadius: 9, overflow: "hidden", background: hexA(t.text, 0.1) }}>
            {s.topLanguages.map((l) => (
              <div key={l.name} style={{ width: `${l.share}%`, background: l.color }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Poster({ s, t }: { s: WrappedStats; t: Theme }) {
  return (
    <div style={{ ...frame(t), flexDirection: "column", justifyContent: "space-between", padding: 56 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Brand t={t} />
        <div style={{ display: "flex", fontSize: 26, color: t.muted }}>{`@${s.login}`}</div>
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 28 }}>
        <div style={{ fontSize: 230, fontWeight: 900, letterSpacing: -12, lineHeight: 0.85, color: t.accent }}>{String(s.year)}</div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 34, lineHeight: 1.25, paddingBottom: 10 }}>
          <span>{`${fmt(s.totalContributions)} contributions`}</span>
          <span style={{ color: t.muted }}>{`${s.longestStreak}-day streak · ${fmt(s.stars)} stars`}</span>
          <span style={{ color: t.muted }}>{s.topLanguages[0] ? `mostly ${s.topLanguages[0].name}` : s.persona.title}</span>
        </div>
      </div>
      <Heat s={s} t={t} cell={16} gap={4} />
    </div>
  );
}

function Headline({ s, t }: { s: WrappedStats; t: Theme }) {
  return (
    <div style={{ ...frame(t), flexDirection: "column", justifyContent: "space-between", padding: 64 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={s.avatarUrl} width={64} height={64} style={{ borderRadius: 32 }} alt="" />
        <div style={{ display: "flex", fontSize: 28, color: t.muted }}>{`${s.name} · GitHub Wrapped ${s.year}`}</div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", fontSize: 76, fontWeight: 850, letterSpacing: -3, lineHeight: 1.05 }}>
        <span style={{ color: t.accent, marginRight: 22 }}>{`${s.persona.title}.`}</span>
        <span>{`${fmt(s.totalContributions)} contributions, ${s.longestStreak} days straight.`}</span>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 40, fontSize: 26, color: t.muted }}>
          <span>{`${fmt(s.activeDays)} active days`}</span>
          <span>{`${fmt(s.stars)} stars`}</span>
          <span>{s.bestMonth ? `peak: ${MONTHS_LONG[s.bestMonth.month]}` : ""}</span>
        </div>
        <Brand t={t} />
      </div>
    </div>
  );
}
