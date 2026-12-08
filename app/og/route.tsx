import { ImageResponse } from "next/og";
import { Card, CARD_H, CARD_W } from "@/lib/card";
import { MONA } from "@/lib/fonts";
import { getWrapped, WrappedError } from "@/lib/github";
import { litLevel, textToColumns } from "@/lib/pixels";
import { fmt, getStyle, getTheme, MONTHS_LONG, plural, type Theme } from "@/lib/themes";
import type { WrappedStats } from "@/lib/types";

export const runtime = "nodejs";

const W = 1200;
const H = 630;
const fonts = ([400, 600, 800] as const).map((weight) => ({
  name: "Mona Sans",
  data: Buffer.from(MONA[weight], "base64"),
  weight,
  style: "normal" as const,
}));

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const year = Number(sp.get("year")) || new Date().getFullYear();
  const t = getTheme(sp.get("theme"));
  const style = getStyle(sp.get("style"));
  const opts = { width: W, height: H, fonts };

  let s: WrappedStats;
  try {
    s = await getWrapped(sp.get("u") ?? "", year, sp.get("mock") === "1");
  } catch (e) {
    const msg = e instanceof WrappedError ? e.message : "Couldn't reach GitHub.";
    return new ImageResponse(<div style={{ ...frame(t), alignItems: "center", justifyContent: "center", fontSize: 36 }}>{msg}</div>, opts);
  }

  const cache = { "Cache-Control": "public, max-age=3600, s-maxage=3600" };
  // format=story is the tall card people save and post; the default wide one is for link previews
  if (sp.get("format") === "story") {
    const host = new URL(req.url).host;
    return new ImageResponse(<Card style={style} s={s} t={t} host={host} />, { width: CARD_W, height: CARD_H, fonts, headers: cache });
  }
  const body = style === "list" ? <BigNumber s={s} t={t} /> : style === "grid" ? <Summary s={s} t={t} /> : <Graph s={s} t={t} />;
  return new ImageResponse(body, { ...opts, headers: cache });
}

/* ---------- pieces ---------- */

const frame = (t: Theme): React.CSSProperties => ({
  width: W,
  height: H,
  display: "flex",
  background: t.bg,
  color: t.ink,
  fontFamily: "Mona Sans",
});

function Header({ s, t }: { s: WrappedStats; t: Theme }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={s.avatarUrl} width={56} height={56} style={{ borderRadius: 28, background: t.scale[0] }} alt="" />
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 26, fontWeight: 600 }}>{s.name}</div>
        <div style={{ fontSize: 20, color: t.muted }}>{`@${s.login}`}</div>
      </div>
    </div>
  );
}

function Footer({ t }: { t: Theme }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 20, color: t.muted }}>
      <div style={{ display: "flex", flexWrap: "wrap", width: 18, gap: 2 }}>
        {[4, 1, 2, 3].map((l) => (
          <div key={l} style={{ width: 8, height: 8, borderRadius: 1, background: t.scale[l] }} />
        ))}
      </div>
      {"git wrapped"}
    </div>
  );
}

/** Contribution graph for the year. */
function Heat({ s, t, cell, gap }: { s: WrappedStats; t: Theme; cell: number; gap: number }) {
  const offset = new Date(Date.UTC(s.year, 0, 1)).getUTCDay();
  const counts = s.days.map((d) => d.count);
  const nz = counts.filter(Boolean).sort((a, b) => a - b);
  const q = (p: number) => nz[Math.floor(p * (nz.length - 1))] ?? 1;
  const lv = (c: number) => (c === 0 ? 0 : c <= q(0.25) ? 1 : c <= q(0.5) ? 2 : c <= q(0.75) ? 3 : 4);
  const cells: (number | null)[] = [...Array(offset).fill(null), ...counts];
  while (cells.length < 53 * 7) cells.push(-1); // rest of the year, not happened yet
  const weeks: (number | null)[][] = [];
  for (let k = 0; k < 53 * 7; k += 7) weeks.push(cells.slice(k, k + 7));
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
                background: c === null ? "transparent" : c === -1 ? t.scale[0] : t.scale[lv(c)],
                opacity: c === -1 ? 0.45 : 1,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** A number drawn in contribution cells. */
function Pixels({ value, t, cell, gap }: { value: string; t: Theme; cell: number; gap: number }) {
  const cols = textToColumns(value);
  return (
    <div style={{ display: "flex", gap }}>
      {cols.map((col, c) => (
        <div key={c} style={{ display: "flex", flexDirection: "column", gap }}>
          {col.map((on, r) => (
            <div key={r} style={{ width: cell, height: cell, borderRadius: 3, background: on ? t.scale[litLevel(c * 7 + r)] : t.scale[0] }} />
          ))}
        </div>
      ))}
    </div>
  );
}

/* ---------- layouts ---------- */

function Graph({ s, t }: { s: WrappedStats; t: Theme }) {
  const stats: [string, string][] = [
    [fmt(s.totalContributions), "contributions"],
    [String(s.longestStreak), "day streak"],
    [fmt(s.activeDays), "active days"],
    [s.bestMonth ? MONTHS_LONG[s.bestMonth.month] : "None", "busiest month"],
  ];
  return (
    <div style={{ ...frame(t), flexDirection: "column", justifyContent: "space-between", padding: "52px 60px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Header s={s} t={t} />
        <div style={{ fontSize: 64, fontWeight: 800, letterSpacing: -1 }}>{String(s.year)}</div>
      </div>
      <Heat s={s} t={t} cell={17} gap={4} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div style={{ display: "flex", gap: 52 }}>
          {stats.map(([v, l]) => (
            <div key={l} style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 40, fontWeight: 800 }}>{v}</div>
              <div style={{ fontSize: 20, color: t.muted }}>{l}</div>
            </div>
          ))}
        </div>
        <Footer t={t} />
      </div>
    </div>
  );
}

function BigNumber({ s, t }: { s: WrappedStats; t: Theme }) {
  const v = fmt(s.totalContributions);
  const cols = textToColumns(v).length;
  const cell = Math.min(40, Math.floor((W - 120 - (cols - 1) * 6) / cols));
  return (
    <div style={{ ...frame(t), flexDirection: "column", justifyContent: "space-between", padding: "52px 60px" }}>
      <Header s={s} t={t} />
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <Pixels value={v} t={t} cell={cell} gap={6} />
        <div style={{ fontSize: 40, fontWeight: 600 }}>{`contributions on GitHub in ${s.year}`}</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: 22, color: t.muted }}>
          {`Longest streak ${plural(s.longestStreak, "day")}. Active on ${plural(s.activeDays, "day")}.`}
        </div>
        <Footer t={t} />
      </div>
    </div>
  );
}

function Summary({ s, t }: { s: WrappedStats; t: Theme }) {
  const rows: [string, string][] = [
    ["Contributions", fmt(s.totalContributions)],
    ["Longest streak", plural(s.longestStreak, "day")],
    ["Busiest month", s.bestMonth ? MONTHS_LONG[s.bestMonth.month] : "None"],
    ["Main language", s.topLanguages[0]?.name ?? "None"],
    ["Stars", fmt(s.stars)],
  ];
  return (
    <div style={{ ...frame(t), padding: "52px 60px", gap: 64 }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 440 }}>
        <Header s={s} t={t} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 120, fontWeight: 800, letterSpacing: -3, lineHeight: 1 }}>{String(s.year)}</div>
          <div style={{ fontSize: 34, fontWeight: 600, marginTop: 12 }}>{s.persona.title}</div>
          <div style={{ fontSize: 22, color: t.muted, marginTop: 8, lineHeight: 1.35 }}>{s.persona.blurb}</div>
        </div>
        <Footer t={t} />
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        {rows.map(([k, v], n) => (
          <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "20px 0", borderBottom: `1px solid ${t.rule}`, borderTop: n === 0 ? `1px solid ${t.rule}` : "none", fontSize: 28 }}>
            <span style={{ color: t.muted }}>{k}</span>
            <span style={{ fontWeight: 600 }}>{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
