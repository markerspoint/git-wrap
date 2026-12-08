import { litLevel, textToColumns } from "@/lib/pixels";

/** A number drawn in contribution-graph cells. */
export function PixelNumber({ value, label, maxCell = 22 }: { value: string; label: string; maxCell?: number }) {
  const cols = textToColumns(value);
  return (
    <div
      className="cells pix"
      role="img"
      aria-label={label}
      style={{ gridTemplateColumns: `repeat(${cols.length}, 1fr)`, width: "100%", maxWidth: cols.length * maxCell }}
    >
      {cols.flatMap((col, c) =>
        col.map((on, r) => (
          <i key={`${c}-${r}`} data-l={on ? litLevel(c * 7 + r) : 0} style={{ ["--c" as string]: c }} />
        )),
      )}
    </div>
  );
}

/** Two-by-two cells used as the logo. */
export function Mark() {
  return (
    <span className="cells" aria-hidden>
      <i data-l="4" />
      <i data-l="1" />
      <i data-l="2" />
      <i data-l="3" />
    </span>
  );
}
