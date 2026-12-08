import { ImageResponse } from "next/og";
import { MONA } from "@/lib/fonts";
import { yearGrid } from "@/lib/pixels";
import { LANG } from "@/lib/themes";

// The picture shown when the home page link is shared.
export const runtime = "nodejs";
export const alt = "git wrapped: your year on GitHub, played back";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const DIGITS = [LANG.HTML, LANG.TypeScript, LANG.CSS, LANG.Ruby];

export default function Image() {
  const year = new Date().getFullYear();
  const grid = yearGrid(year);
  return new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f1e05a", color: "#14110f", fontFamily: "Mona Sans", padding: "56px 64px" }}>
        <div style={{ display: "flex", gap: 4 }}>
          {grid.map((col, c) => (
            <div key={c} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {col.map((d, r) => (
                <div key={r} style={{ width: 16, height: 16, borderRadius: 3, background: d === null ? "#dccb4b" : DIGITS[d % 4] }} />
              ))}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 92, fontWeight: 800, letterSpacing: -3, lineHeight: 1 }}>{`Your ${year} on GitHub,`}</div>
          <div style={{ display: "flex", fontSize: 92, fontWeight: 800, letterSpacing: -3, lineHeight: 1.05 }}>played back.</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 30, fontWeight: 600 }}>
          <div style={{ display: "flex" }}>Enter a username. Watch the story. Save the card.</div>
          <div style={{ display: "flex" }}>git wrapped</div>
        </div>
      </div>
    ),
    { ...size, fonts: ([400, 600, 800] as const).map((weight) => ({ name: "Mona Sans", data: Buffer.from(MONA[weight], "base64"), weight, style: "normal" as const })) },
  );
}
