// A 5×7 digit "font" drawn with contribution-graph cells.
// Each glyph is 7 rows; each row is a string of 0/1 columns.
const GLYPHS: Record<string, string[]> = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  ",": ["0", "0", "0", "0", "0", "1", "1"],
};

/** Returns columns (each an array of 7 booleans, Sunday→Saturday like the real graph). */
export function textToColumns(text: string): boolean[][] {
  const cols: boolean[][] = [];
  [...text].forEach((ch, i) => {
    const g = GLYPHS[ch];
    if (!g) return;
    if (i > 0) cols.push(Array(7).fill(false));
    for (let c = 0; c < g[0].length; c++) cols.push(g.map((row) => row[c] === "1"));
  });
  return cols;
}

/** Deterministic 0..1 noise so server and client render the same cells. */
export function noise(i: number, salt = 0) {
  const x = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** Lit cells use the two darkest levels: varied enough to look like real days, dark enough to read. */
export const litLevel = (i: number, salt = 0) => (noise(i, salt) < 0.7 ? 4 : 3);

/**
 * The landing hero: a 53-week grid with the year written in it,
 * surrounded by a sparse scatter of quiet days.
 */
export function yearGrid(year: number): number[][] {
  const glyph = textToColumns(String(year));
  const start = Math.floor((53 - glyph.length) / 2);
  return Array.from({ length: 53 }, (_, c) =>
    Array.from({ length: 7 }, (_, r) => {
      const i = c * 7 + r;
      const g = glyph[c - start];
      if (g) return g[r] ? litLevel(i, 3) : 0;
      const n = noise(i, 9);
      return n < 0.08 ? 1 : 0;
    }),
  );
}
