import type { Day, Language, WrappedStats } from "./types";

const UA = { "User-Agent": "git-wrapped" };
const REVALIDATE = 60 * 60; // 1 hour

export class WrappedError extends Error {
  constructor(message: string, public status = 500) {
    super(message);
  }
}

export const isValidLogin = (u: string) => /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(u);

export async function getWrapped(login: string, year: number, mock = false): Promise<WrappedStats> {
  if (!isValidLogin(login)) throw new WrappedError("GitHub usernames use letters, numbers and single hyphens.", 400);
  if (mock) return mockStats(login, year);
  const token = process.env.GITHUB_TOKEN;
  return token ? fromGraphQL(login, year, token) : fromPublic(login, year);
}

/* ------------------------------------------------------------------ */
/* GraphQL (preferred, needs GITHUB_TOKEN)                             */
/* ------------------------------------------------------------------ */

const QUERY = `
query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    login name avatarUrl
    followers { totalCount }
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalPullRequestReviewContributions
      restrictedContributionsCount
      totalRepositoriesWithContributedCommits
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
      commitContributionsByRepository(maxRepositories: 100) {
        repository {
          nameWithOwner stargazerCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { totalSize edges { size node { name color } } }
        }
        contributions { totalCount }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: STARGAZERS, direction: DESC }) {
      nodes {
        stargazerCount
        languages(first: 5, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } }
      }
    }
  }
}`;

async function fromGraphQL(login: string, year: number, token: string): Promise<WrappedStats> {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { ...UA, Authorization: `bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      query: QUERY,
      variables: { login, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` },
    }),
    next: { revalidate: REVALIDATE },
  });
  if (!res.ok) throw new WrappedError(`GitHub returned an error (${res.status}). Try again in a minute.`, 502);
  const json = await res.json();
  const u = json?.data?.user;
  if (!u) throw new WrappedError(`There is no GitHub account called @${login}. Check the spelling.`, 404);

  const cc = u.contributionsCollection;
  const days: Day[] = cc.contributionCalendar.weeks
    .flatMap((w: any) => w.contributionDays)
    .map((d: any) => ({ date: d.date, count: d.contributionCount }));

  // Languages: split your commits in each repository across that repository's languages,
  // in proportion to how much of its code is in each. 100 commits to a repo that is
  // 70% TypeScript and 30% CSS count as 70 TypeScript and 30 CSS.
  const langScore = new Map<string, { color: string; score: number }>();
  const byRepo = cc.commitContributionsByRepository as any[];
  const sampled = await languagesFromCommits(u.login, year, token, byRepo);
  for (const r of byRepo) {
    const touched = sampled.get(r.repository.nameWithOwner);
    if (touched) {
      for (const [name, share] of touched) {
        const cur = langScore.get(name) ?? { color: LANG_COLORS[name] ?? "#8b949e", score: 0 };
        cur.score += r.contributions.totalCount * share;
        langScore.set(name, cur);
      }
      continue;
    }
    const edges = ((r.repository.languages?.edges ?? []) as any[]).filter((e) => !NOT_CODE.has(e.node.name));
    const total = edges.reduce((sum, e) => sum + weight(e.node.name, e.size), 0);
    if (!total) continue;
    for (const e of edges) {
      const cur = langScore.get(e.node.name) ?? { color: e.node.color ?? "#888888", score: 0 };
      cur.score += r.contributions.totalCount * (weight(e.node.name, e.size) / total);
      langScore.set(e.node.name, cur);
    }
  }
  if (langScore.size === 0) {
    for (const repo of u.repositories.nodes) {
      for (const e of repo.languages.edges) {
        if (NOT_CODE.has(e.node.name)) continue;
        const cur = langScore.get(e.node.name) ?? { color: e.node.color ?? "#888", score: 0 };
        cur.score += e.size;
        langScore.set(e.node.name, cur);
      }
    }
  }

  const top = byRepo[0];
  return finalize({
    login: u.login,
    name: u.name || u.login,
    avatarUrl: u.avatarUrl,
    year,
    source: "graphql",
    languageBasis: sampled.size ? "changes" : "contents",
    totalContributions: cc.contributionCalendar.totalContributions,
    commits: cc.totalCommitContributions + cc.restrictedContributionsCount,
    pullRequests: cc.totalPullRequestContributions,
    issues: cc.totalIssueContributions,
    reviews: cc.totalPullRequestReviewContributions,
    reposContributedTo: cc.totalRepositoriesWithContributedCommits,
    stars: u.repositories.nodes.reduce((s: number, r: any) => s + r.stargazerCount, 0),
    followers: u.followers.totalCount,
    topLanguages: toLanguages(langScore),
    topRepo: top
      ? { name: top.repository.nameWithOwner, commits: top.contributions.totalCount, stars: top.repository.stargazerCount }
      : null,
    days,
  });
}

/* ------------------------------------------------------------------ */
/* Languages from what the commits actually changed                    */
/* ------------------------------------------------------------------ */

const EXT: Record<string, string> = {
  ts: "TypeScript", tsx: "TypeScript", mts: "TypeScript", cts: "TypeScript",
  js: "JavaScript", jsx: "JavaScript", mjs: "JavaScript", cjs: "JavaScript",
  php: "PHP", vue: "Vue", svelte: "Svelte", py: "Python", go: "Go", rs: "Rust", java: "Java", kt: "Kotlin",
  swift: "Swift", dart: "Dart", rb: "Ruby", c: "C", h: "C", cpp: "C++", cc: "C++", hpp: "C++", ino: "C++",
  cs: "C#", css: "CSS", scss: "SCSS", html: "HTML", qml: "QML", sh: "Shell", lua: "Lua", ex: "Elixir", zig: "Zig",
};
// generated, vendored or bundled files say nothing about what someone wrote
const SKIP = /(^|\/)(node_modules|vendor|dist|build|public\/build|\.next|storage|coverage)\/|\.min\.|\.map$|\.d\.ts$|-lock\.|\.lock$/;

function languageOf(file: string): string | null {
  if (SKIP.test(file)) return null;
  if (file.endsWith(".blade.php")) return null; // templates and styles are not ranked, see MARKUP
  const lang = EXT[file.split(".").pop()?.toLowerCase() ?? ""] ?? null;
  return lang && !MARKUP.includes(lang) ? lang : null;
}

const REPOS_SAMPLED = 10;
const COMMITS_SAMPLED = 8;

/**
 * For the repositories with the most commits, look at a spread of the user's own commits this year
 * and measure which languages the changed lines were in. Every sampled commit counts the same, so one
 * huge commit cannot drown out the rest. Returns repo -> (language -> share of that repo's commits).
 * Any failure (rate limit, no access) just leaves that repository out, and the caller falls back.
 */
async function languagesFromCommits(login: string, year: number, token: string, byRepo: any[]) {
  const headers = { ...UA, Authorization: `bearer ${token}`, Accept: "application/vnd.github+json" };
  const out = new Map<string, Map<string, number>>();
  const top = [...byRepo].sort((a, b) => b.contributions.totalCount - a.contributions.totalCount).slice(0, REPOS_SAMPLED);

  await Promise.all(
    top.map(async (r) => {
      const repo: string = r.repository.nameWithOwner;
      try {
        const list = await fetch(
          `https://api.github.com/repos/${repo}/commits?author=${login}&since=${year}-01-01T00:00:00Z&until=${year}-12-31T23:59:59Z&per_page=100`,
          { headers, next: { revalidate: REVALIDATE } },
        );
        if (!list.ok) return;
        const commits = ((await list.json()) as any[]).filter((c) => (c.parents?.length ?? 1) < 2); // no merge commits
        if (!commits.length) return;
        const step = Math.max(1, Math.floor(commits.length / COMMITS_SAMPLED));
        const picks = commits.filter((_, k) => k % step === 0).slice(0, COMMITS_SAMPLED);

        const shares = new Map<string, number>();
        let counted = 0;
        await Promise.all(
          picks.map(async (c) => {
            // a commit never changes, so its details can be cached for a long time
            const res = await fetch(`https://api.github.com/repos/${repo}/commits/${c.sha}`, { headers, next: { revalidate: 60 * 60 * 24 * 30 } });
            if (!res.ok) return;
            const files = ((await res.json()).files ?? []) as { filename: string; changes: number }[];
            const lines = new Map<string, number>();
            for (const f of files) {
              const lang = languageOf(f.filename);
              if (lang) lines.set(lang, (lines.get(lang) ?? 0) + f.changes);
            }
            const total = [...lines.values()].reduce((x, y) => x + y, 0);
            if (!total) return;
            counted++;
            for (const [lang, n] of lines) shares.set(lang, (shares.get(lang) ?? 0) + n / total);
          }),
        );
        if (counted < 2) return; // too little to go on
        for (const [lang, v] of shares) shares.set(lang, v / counted);
        out.set(repo, shares);
      } catch {
        // leave this repository to the fallback
      }
    }),
  );
  return out;
}

/* ------------------------------------------------------------------ */
/* Public fallback (no token): scrape calendar + unauthenticated REST  */
/* ------------------------------------------------------------------ */

async function fromPublic(login: string, year: number): Promise<WrappedStats> {
  const userRes = await fetch(`https://api.github.com/users/${login}`, { headers: UA, next: { revalidate: REVALIDATE } });
  if (userRes.status === 404) throw new WrappedError(`There is no GitHub account called @${login}. Check the spelling.`, 404);
  if (!userRes.ok) throw new WrappedError("GitHub is limiting requests right now. Try again in an hour, or add a GITHUB_TOKEN to the server.", 503);
  const user = await userRes.json();

  const [calRes, reposRes] = await Promise.all([
    fetch(`https://github.com/users/${login}/contributions?from=${year}-01-01&to=${year}-12-31`, {
      headers: UA,
      next: { revalidate: REVALIDATE },
    }),
    fetch(`https://api.github.com/users/${login}/repos?per_page=100&type=owner&sort=pushed`, {
      headers: UA,
      next: { revalidate: REVALIDATE },
    }),
  ]);
  const days = calRes.ok ? parseCalendar(await calRes.text(), year) : [];
  const repos: any[] = reposRes.ok ? await reposRes.json() : [];
  const own = repos.filter((r) => !r.fork);

  // Languages: bytes of code in the repositories pushed to this year (up to 8, to stay inside the rate limit).
  const langScore = new Map<string, { color: string; score: number }>();
  const pushed = own.filter((r) => String(r.pushed_at ?? "").startsWith(String(year))).slice(0, 8);
  const perRepo = await Promise.all(
    pushed.map(async (r) => {
      try {
        const res = await fetch(`https://api.github.com/repos/${r.full_name}/languages`, { headers: UA, next: { revalidate: REVALIDATE } });
        return res.ok ? ((await res.json()) as Record<string, number>) : null;
      } catch {
        return null;
      }
    }),
  );
  for (const langs of perRepo) {
    if (!langs) continue;
    for (const [name, bytes] of Object.entries(langs)) {
      if (NOT_CODE.has(name)) continue;
      const cur = langScore.get(name) ?? { color: LANG_COLORS[name] ?? "#8b949e", score: 0 };
      cur.score += weight(name, bytes);
      langScore.set(name, cur);
    }
  }
  if (langScore.size === 0) {
    for (const r of own) {
      if (!r.language) continue;
      const cur = langScore.get(r.language) ?? { color: LANG_COLORS[r.language] ?? "#8b949e", score: 0 };
      cur.score += 1;
      langScore.set(r.language, cur);
    }
  }
  const recent = own
    .filter((r) => String(r.pushed_at ?? "").startsWith(String(year)))
    .sort((a, b) => b.stargazers_count - a.stargazers_count)[0];

  const total = days.reduce((s, d) => s + d.count, 0);
  return finalize({
    login: user.login,
    name: user.name || user.login,
    avatarUrl: user.avatar_url,
    year,
    source: "public",
    totalContributions: total,
    commits: total, // breakdown not available without a token
    pullRequests: 0,
    issues: 0,
    reviews: 0,
    reposContributedTo: own.filter((r) => String(r.pushed_at ?? "").startsWith(String(year))).length,
    stars: own.reduce((s, r) => s + (r.stargazers_count ?? 0), 0),
    followers: user.followers ?? 0,
    topLanguages: toLanguages(langScore),
    topRepo: recent ? { name: recent.full_name, commits: 0, stars: recent.stargazers_count } : null,
    days,
  });
}

export function parseCalendar(html: string, year: number): Day[] {
  const ids = new Map<string, string>(); // td id -> date
  for (const m of html.matchAll(/<td[^>]*?data-date="(\d{4}-\d{2}-\d{2})"[^>]*?id="([^"]+)"/g)) ids.set(m[2], m[1]);
  for (const m of html.matchAll(/<td[^>]*?id="([^"]+)"[^>]*?data-date="(\d{4}-\d{2}-\d{2})"/g)) ids.set(m[1], m[2]);
  const counts = new Map<string, number>();
  for (const m of html.matchAll(/<tool-tip[^>]*?for="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
    const date = ids.get(m[1]);
    if (!date) continue;
    const n = m[2].match(/^([\d,]+) contribution/);
    counts.set(date, n ? Number(n[1].replace(/,/g, "")) : 0);
  }
  for (const date of ids.values()) if (!counts.has(date)) counts.set(date, 0);
  return [...counts.entries()]
    .filter(([d]) => d.startsWith(String(year)))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));
}

/* ------------------------------------------------------------------ */
/* Mock / demo                                                         */
/* ------------------------------------------------------------------ */

function mockStats(login: string, year: number): WrappedStats {
  let seed = [...login].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const days: Day[] = [];
  const start = Date.UTC(year, 0, 1);
  const end = Math.min(Date.UTC(year, 11, 31), Date.now());
  let mood = 0.6;
  for (let t = start; t <= end; t += 86400000) {
    const d = new Date(t);
    const weekend = d.getUTCDay() === 0 || d.getUTCDay() === 6;
    mood = Math.min(0.95, Math.max(0.2, mood + (rand() - 0.5) * 0.15));
    const active = rand() < (weekend ? mood * 0.55 : mood);
    days.push({ date: d.toISOString().slice(0, 10), count: active ? 1 + Math.floor(rand() ** 2 * 22) : 0 });
  }
  const total = days.reduce((s, d) => s + d.count, 0);
  const langs = new Map<string, { color: string; score: number }>([
    ["TypeScript", { color: "#3178c6", score: 40 + rand() * 30 }],
    ["Python", { color: "#3572A5", score: 15 + rand() * 25 }],
    ["Go", { color: "#00ADD8", score: 5 + rand() * 15 }],
    ["Rust", { color: "#dea584", score: rand() * 12 }],
    ["CSS", { color: "#663399", score: rand() * 8 }],
  ]);
  return finalize({
    login,
    name: login,
    avatarUrl: `https://avatars.githubusercontent.com/${login}`,
    year,
    source: "mock",
    totalContributions: total,
    commits: Math.round(total * 0.72),
    pullRequests: Math.round(total * 0.12),
    issues: Math.round(total * 0.05),
    reviews: Math.round(total * 0.11),
    reposContributedTo: 6 + Math.floor(rand() * 20),
    stars: Math.floor(rand() * 2400),
    followers: Math.floor(rand() * 900),
    topLanguages: toLanguages(langs),
    topRepo: { name: `${login}/side-project`, commits: Math.round(total * 0.3), stars: Math.floor(rand() * 800) },
    days,
  });
}

/* ------------------------------------------------------------------ */
/* Derived stats                                                       */
/* ------------------------------------------------------------------ */

type Base = Omit<
  WrappedStats,
  "activeDays" | "longestStreak" | "longestStreakStart" | "longestStreakEnd" | "bestDay" | "bestMonth" | "months" | "weekdays" | "persona"
>;

function finalize(b: Base): WrappedStats {
  const today = new Date().toISOString().slice(0, 10);
  const days = b.days.filter((d) => d.date <= today);
  const months = Array(12).fill(0);
  const weekdays = Array(7).fill(0);
  let activeDays = 0, run = 0, runStart = "", best = 0, bestStart: string | null = null, bestEnd: string | null = null;
  let bestDay: Day | null = null;

  for (const d of days) {
    const dt = new Date(d.date + "T00:00:00Z");
    months[dt.getUTCMonth()] += d.count;
    weekdays[dt.getUTCDay()] += d.count;
    if (d.count > 0) {
      activeDays++;
      if (run === 0) runStart = d.date;
      run++;
      if (run > best) [best, bestStart, bestEnd] = [run, runStart, d.date];
      if (!bestDay || d.count > bestDay.count) bestDay = d;
    } else run = 0;
  }
  const bm = months.reduce((iMax, v, i, a) => (v > a[iMax] ? i : iMax), 0);

  const stats: WrappedStats = {
    ...b,
    days,
    activeDays,
    longestStreak: best,
    longestStreakStart: bestStart,
    longestStreakEnd: bestEnd,
    bestDay,
    bestMonth: months[bm] > 0 ? { month: bm, count: months[bm] } : null,
    months,
    weekdays,
    persona: { title: "", blurb: "" },
  };
  stats.persona = persona(stats);
  return stats;
}

function persona(s: WrappedStats): { title: string; blurb: string } {
  const total = s.weekdays.reduce((a, b) => a + b, 0) || 1;
  const weekendShare = (s.weekdays[0] + s.weekdays[6]) / total;
  const elapsed = s.days.length || 1;
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  if (s.totalContributions === 0) return { title: "Quiet year", blurb: `No public contributions in ${s.year}.` };
  if (s.longestStreak >= 60) return { title: "Streak keeper", blurb: `You contributed ${s.longestStreak} days in a row.` };
  if (weekendShare > 0.35) return { title: "Weekend builder", blurb: `${pct(weekendShare)} of your contributions landed on a Saturday or Sunday.` };
  if (s.reviews > s.commits * 0.4 && s.reviews > 20) return { title: "Reviewer", blurb: `You reviewed ${s.reviews} pull requests — almost as much reading as writing.` };
  if (s.activeDays / elapsed > 0.7) return { title: "Steady shipper", blurb: `You were active on ${pct(s.activeDays / elapsed)} of days this year.` };
  const peak = Math.max(...s.months) / (s.totalContributions / 12 || 1);
  if (peak > 2.5) return { title: "Sprinter", blurb: `Your busiest month was ${peak.toFixed(1)}× your average.` };
  if (s.topLanguages.length >= 4) return { title: "Polyglot", blurb: `You wrote in ${s.topLanguages.length} languages this year.` };
  return { title: "Builder", blurb: `You contributed on ${s.activeDays} days this year.` };
}

function toLanguages(m: Map<string, { color: string; score: number }>): Language[] {
  const total = [...m.values()].reduce((s, v) => s + v.score, 0) || 1;
  return [...m.entries()]
    .sort((a, b) => b[1].score - a[1].score)
    .slice(0, 5)
    .map(([name, v]) => ({ name, color: v.color, share: Math.round((v.score / total) * 1000) / 10 }));
}

/**
 * Template and styling languages are left out of the language ranking. The ranking splits commits by
 * what is in the whole repository, not by what each commit touched, so a repository holding a lot of
 * Blade or HTML views would count every commit there as mostly Blade, even when the work was in TSX or PHP.
 */
const MARKUP = [
  "Blade", "HTML", "CSS", "SCSS", "Sass", "Less", "Stylus", "Twig", "EJS", "Handlebars", "Mustache",
  "Pug", "Haml", "Smarty", "Liquid", "Jinja", "HTML+ERB", "HTML+Razor", "Nunjucks",
];
const weight = (_name: string, bytes: number) => bytes;

/** Things GitHub counts as languages that nobody would call "the language I wrote". */
const NOT_CODE = new Set(["Jupyter Notebook", "Dockerfile", "Makefile", "Procfile", "Batchfile", "CMake", "Roff", "TeX", ...MARKUP]);

const LANG_COLORS: Record<string, string> = {
  Blade: "#f7523f", QML: "#44a51c", SCSS: "#c6538c",
  TypeScript: "#3178c6", JavaScript: "#f1e05a", Python: "#3572A5", Go: "#00ADD8", Rust: "#dea584",
  Java: "#b07219", "C++": "#f34b7d", C: "#555555", "C#": "#178600", PHP: "#4F5D95", Ruby: "#701516",
  Swift: "#F05138", Kotlin: "#A97BFF", Dart: "#00B4AB", HTML: "#e34c26", CSS: "#663399", Shell: "#89e051",
  Vue: "#41b883", Svelte: "#ff3e00", Lua: "#000080", Elixir: "#6e4a7e", Zig: "#ec915c",
};
