# git wrapped

A year of GitHub contributions, played back as a tappable story, for any username. Inspired by git-wrapped.com.

Each slide is a flat, full-bleed colour pair taken from the colours GitHub uses for languages (TypeScript blue, JavaScript yellow, HTML orange, CSS purple…), with a colour wipe between slides. Big numbers are drawn in contribution-graph cells, the language slide takes the colour of your top language, and the type is Mona Sans.

## Features

- **Story mode** (`/2026?u=<username>`): auto‑advancing slides with progress bars. Tap right/left to skip, hold to pause, arrow keys on desktop.
  - Total contributions + breakdown (commits, PRs, issues, reviews)
  - Active days + contribution heatmap
  - Longest streak (with dates)
  - Best month (bar chart)
  - Favourite weekday + biggest single day
  - Top languages
  - Stars earned + MVP repo
  - A one-line title for the year (e.g. "Streak keeper", "Weekend builder"), backed by the stat that earned it
- **Save image**: three layouts (Graph, Big number, Summary) × five language-colour themes (TypeScript, JavaScript, CSS, Shell, Ruby). Rendered as a 1200×630 PNG at `/og`, so links unfurl nicely on X, Slack, Discord, etc.
- **Compare** (`/vs?a=<user>&b=<user>`): compare two devs' contributions, commits, streaks, active days, PRs, stars and followers.
- **Demo mode**: add `&mock=1` to any URL for generated data (no API calls).
- **Past years**: `/2025?u=<username>` works for any year from 2008 on.
- **JSON API**: `/api/wrapped?u=<username>&year=2026`.

## Getting started

```bash
npm install
cp .env.example .env.local   # then paste a GitHub token
npm run dev
```

Open http://localhost:3000.

### GitHub token

Set `GITHUB_TOKEN` to a GitHub personal access token. It doesn't need any scopes, because the app reads public data only. With the token, the app uses the GraphQL API to get the full commit, PR, issue and review breakdown.

Without the token, the app falls back to the public contribution calendar and the unauthenticated REST API. That fallback gives total contributions only and is limited to 60 requests per hour.

## Deploy

Works out of the box on Vercel (or any Node host): import the repo, add `GITHUB_TOKEN` as an environment variable, deploy. Responses are cached for an hour.

## Stack

Next.js 15 (App Router), React 19, TypeScript, `next/og` for share images, Mona Sans via Fontsource, plain CSS.

```
app/
  page.tsx            landing
  [year]/page.tsx     story for a user/year
  vs/page.tsx         compare two accounts
  og/route.tsx        share image PNG (graph | number | summary)
  api/wrapped/        JSON stats
components/Story.tsx  slides, autoplay, save/share UI
components/Cells.tsx  numbers drawn in contribution cells
lib/pixels.ts         5×7 digit glyphs, hero grid
lib/github.ts         GraphQL + public fallback + mock + derived stats
lib/themes.ts         colours, card styles
```

Not affiliated with GitHub.
