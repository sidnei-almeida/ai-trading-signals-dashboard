<p align="center">
  <img src="./images/header.png" alt="RL Portfolio Allocation Dashboard" width="920" />
</p>

<h1 align="center">RL Portfolio Allocation Dashboard</h1>

<p align="center">
  <strong>Next.js · TypeScript · Tailwind · Recharts · PPO / ONNX · Paper trading</strong><br />
  <em>Research dashboard for PPO-based portfolio allocation, historical market replay, and simulated execution.</em>
</p>

<p align="center">
  <a href="https://github.com/sidnei-almeida/ai-trading-signals-dashboard"><strong>View on GitHub</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/sidnei-almeida/deep-rl-trading-agent">PPO training repo</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-000000?logo=next.js&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Recharts-3-E6522C?logo=apache&logoColor=white" alt="Recharts" />
  <img src="https://img.shields.io/badge/Zustand-State-764ABC?logo=redux&logoColor=white" alt="Zustand" />
  <img src="https://img.shields.io/badge/PPO-Policy-284139" alt="PPO Policy" />
  <img src="https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white" alt="Vercel" />
</p>

---

## What this is

A **dark, operations-style dashboard** for reinforcement-learning portfolio allocation research. It surfaces PPO target weights, mode-adjusted guardrails, historical equity replay, and a full **paper-trading control plane** — without claiming live brokerage connectivity.

The UI loads market and policy data through **Next.js BFF routes** (`/api/*`). **There is no external model server:** the PPO policy runs inside the Next.js process, and results are persisted in **Neon Postgres**, so a Vercel deployment is fully self-contained — no cold starts, no third-party inference host.

> **Inference:** PPO policy for a fixed **S&amp;P 500 tech basket** (AAPL, MSFT, GOOGL, AMZN, NVDA), trained in [deep-rl-trading-agent](https://github.com/sidnei-almeida/deep-rl-trading-agent) and exported from `ppo_policy_100k.onnx`.

### How the model runs on Vercel

The exported ONNX graph is a small MLP — `11 → 64 → 64 → 5`, `tanh` activations, ~10k float32 parameters, Gemm and Tanh operators only. Instead of bundling an ONNX runtime into the serverless function, `scripts/export-ppo-weights.py` extracts the tensors into `src/lib/ppo/ppo-weights.ts` (base64 float32) and `src/lib/ppo/policy.ts` replays the forward pass in plain TypeScript.

- **Zero runtime dependencies** — no `onnxruntime`, no native binaries, no model download at boot
- **Deterministic** — inference returns the Gaussian mean rather than sampling `N(mean, exp(log_std))`, so curves are reproducible across requests
- **Verified** — `npm test` reproduces the training notebook's result on unseen data ($324,964 on the 2023–2024 split)
- **Same input order as training** — the network was trained on alphabetical tickers (AAPL, AMZN, GOOGL, MSFT, NVDA); `runPolicy` converts to and from the app's order in one place
- **Fast** — the complete backtest (about 3,000 policy evaluations) runs in well under 100 ms

---

## Pages & workflow

| Route | Purpose |
|-------|---------|
| **Overview** `/` | KPI strip, portfolio performance vs buy &amp; hold, AI signal engine, exposure, market watch, guardrails, execution queue, activity feed |
| **Portfolio** `/portfolio` | Analytics KPIs, performance / drawdown / return distribution, holdings, correlation heatmap, contribution breakdown |
| **Policy Inference** `/policy` | Model metadata, observation snapshot, PPO output, inference diagnostics |
| **Risk Controls** `/risk` | Guardrail status, exposure, rebalance risk review, blocked legs, limit utilization, simulated queue |
| **Market Watch** `/watch` | KPI strip, price table &amp; trends, signal breakdown, data-source status |
| **Settings** `/settings` | Operating mode, guardrails, API &amp; session, replay, agent runtime, safety &amp; reset |

```mermaid
flowchart LR
  USER[Operator]
  UI[Next.js Dashboard]
  BFF["/api/* BFF"]
  CSV[(Bundled CSV)]
  PG[(Neon Postgres)]
  PPO[PPO policy · in-process]
  STORE[Zustand session]

  USER --> UI
  UI --> STORE
  UI --> BFF
  BFF --> PG
  CSV -->|sync on boot| PG
  PPO -->|store backtest| PG
  PG --> BFF --> UI
```

---

## Main features

### Overview & session control

- **KPI strip** — net worth, daily P/L, open positions, AI signal, confidence, sentiment, risk exposure, operating mode
- **Portfolio performance** — agent equity vs buy &amp; hold; live replay overlay; 30d / 90d / unseen / all ranges, with a marker where training data ends
- **AI Signal Engine** — mode-adjusted signal, agent persona, confidence bar, regime, thesis
- **Top bar controls** — start / pause / reset / rebalance simulation / emergency stop
- **Operating modes** — Conservative · Balanced · Aggressive (guardrails + rebalance intensity)

### Portfolio analytics

- Drawdown and return-distribution charts
- Per-asset exposure bars with shared color palette
- Correlation heatmap and contribution breakdown
- Holdings table with PPO targets and allocation deltas

### Policy & risk

- **PPO policy output** — softmax weights over the in-process policy inference
- **Observation snapshot** — vector fed to the policy (collapsible raw view)
- **Guardrail monitoring** — utilization, blocked recommendations, rebalance step limits
- **Simulated execution queue** — legs with guardrail column on Risk page

### Market watch & replay

- Normalized multi-asset price trend (replay cursor)
- Signal breakdown (buy / hold / sell bias counts and deltas)
- **Historical replay engine** — day-by-day paper session over the stored `price_history`
- Data-source strip with the date of the latest bar, flagged when the daily refresh stops

### Settings & safety

- Guardrail sliders synced to operating mode
- Session reset, activity feed clear, guardrail restore, dashboard refresh
- Developer diagnostics (collapsible)

---

## Design system

Built for long monitoring sessions: low-glare **noir** base, **wasabi** secondary text, **khaki** primary values, **earth** accent for warnings and CTAs.

| Element | Implementation |
|---------|----------------|
| **Typography** | [Sora](https://fonts.google.com/specimen/Sora) (UI) + [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) (tickers, metrics, tables) via `next/font` |
| **Brand mark** | Emerald tile + layers glyph — `src/components/brand/brand-logo-mark.tsx`, favicon, web manifest |
| **Cards** | `#1a2826` panels, `rgba(128,144,118,0.12)` borders, nested tiles `#223330` |
| **Charts** | Per-asset palette (AAPL green · MSFT blue · GOOGL khaki · AMZN earth · NVDA purple); agent line `#4ade80` |
| **Tables** | IBM Plex Mono headers `#5a6b5e`; khaki tickers; semantic positive / negative cells |
| **Sidebar** | Collapsible nav groups (Main · Control · System); mode switcher; session status chip |

Tokens and overrides live in `src/app/dashboard-theme.css`, `src/app/globals.css`, and `src/lib/chart-styles.ts`.

---

## Operating modes

| Mode | Behavior (summary) |
|------|---------------------|
| **Conservative** | Lower exposure, slower rebalancing, higher cash reserve |
| **Balanced** | Default guardrails and rebalance intensity |
| **Aggressive** | Higher single-asset cap, faster reaction to PPO targets |

Mode changes are logged in the **Signal &amp; Execution Feed** as simulated operator events.

---

## Tech stack

| Layer | Choice |
|-------|--------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS v4 + dashboard theme CSS |
| UI primitives | shadcn / Radix |
| Charts | Recharts 3 |
| State | Zustand (persisted session) |
| Icons | Lucide React |
| Data | Neon Postgres, seeded from bundled CSV history |
| Inference | PPO weights exported from ONNX, replayed in TypeScript |

---

## Environment

Copy `.env.example` to `.env.local`:

```env
# Production URL (Vercel) — Open Graph, manifest, canonical links
# NEXT_PUBLIC_SITE_URL=https://your-app.vercel.app

# Neon Postgres — stores market bars and precomputed PPO backtests
NEON_POSTGRES=postgresql://USER:PASSWORD@HOST.neon.tech/DB?sslmode=require

# Optional: override the remote sp500.csv used when no CSV ships with the build
# MARKET_DATA_SP500_CSV_URL=
```

| Variable | Purpose |
|----------|---------|
| `NEXT_PUBLIC_SITE_URL` | Canonical URL on Vercel (recommended in production) |
| `NEON_POSTGRES` | Neon connection string. Without it the dashboard recomputes from CSV on every request |
| `MARKET_DATA_SP500_CSV_URL` | Fallback price history, only if no CSV is present on disk |

---

## Quick start

```bash
git clone https://github.com/sidnei-almeida/ai-trading-signals-dashboard.git
cd ai-trading-signals-dashboard

npm install
cp .env.example .env.local     # then set NEON_POSTGRES

# Create the Postgres tables (idempotent)
npm run db:migrate

# Optional: download current prices from Yahoo Finance into data/market/
npm run data:refresh

npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> **Note:** `NEON_POSTGRES` is optional for local work — without it the dashboard runs the backtest in-process on every request. `data/sp500.csv` ships with the repository, so it replays a full PPO backtest out of the box; `npm run data:refresh` upgrades it to full OHLCV bars up to today.

### Production build

```bash
npm run build
npm start
```

---

## Deploy on Vercel

1. Import this repository on [Vercel](https://vercel.com).
2. Framework preset: **Next.js** (default).
3. Recommended environment variables:

   | Variable | Example |
   |----------|---------|
   | `NEXT_PUBLIC_SITE_URL` | `https://your-app.vercel.app` |
   | `NEON_POSTGRES` | `postgresql://…@….neon.tech/neondb?sslmode=require` |

4. Run `npm run db:migrate` once against the Neon project.
5. Deploy. The daily price refresh is declared in `vercel.json` and starts with the first production deployment.
6. Run `vercel schedules invoke refresh-market-data` to load current prices right away.

   No inference service to provision — the policy weights are part of the bundle.

Favicon, Apple touch icon, `site.webmanifest`, and Open Graph image are generated from `src/app/icon.svg`, `src/app/apple-icon.svg`, and `src/app/opengraph-image.tsx`.

---

## Repository structure

```
ai-trading-signals-dashboard/
├── public/
│   ├── brand/logo-mark.svg       # Brand mark (favicon source)
│   └── site.webmanifest
├── images/
│   └── header.png                # README hero banner
├── data/
│   ├── sp500.csv                 # Bundled close-only history (2015 →)
│   └── market/prices.csv         # data:refresh output (gitignored)
├── models/
│   └── ppo_policy_100k.onnx      # Source checkpoint for the weight export
├── scripts/
│   ├── refresh-market-data.ts    # Yahoo Finance → local CSV
│   ├── db-migrate.ts             # Applies src/lib/db/schema.sql to Neon
│   └── export-ppo-weights.py     # ONNX → src/lib/ppo/ppo-weights.ts
├── src/
│   ├── app/
│   │   ├── (dashboard)/          # Overview, Portfolio, Policy, Risk, Watch, Settings
│   │   ├── api/                  # BFF: dashboard-data, health, predict, market-data
│   │   ├── icon.svg · apple-icon.svg · opengraph-image.tsx
│   │   └── layout.tsx
│   ├── components/
│   │   ├── brand/                # BrandLogoMark
│   │   ├── charts/               # Performance, drawdown, allocation, …
│   │   ├── dashboard/            # Shared panels (KPI, signal engine, queue, …)
│   │   ├── layout/               # Sidebar, topbar, shell
│   │   ├── market-watch/ · portfolio/ · policy/ · risk/ · settings/
│   │   └── ui/                   # shadcn primitives
│   ├── hooks/                    # Bootstrap, replay, market watch, analytics
│   ├── lib/                      # Metrics, replay, operating modes
│   │   ├── db/                   # Neon client, schema, repositories, sync
│   │   └── ppo/                  # Weights, TypeScript policy, backtest
│   ├── store/                    # Zustand dashboard store
│   └── types/rl-trading.ts
├── readme_model.md               # README style reference
├── .env.example
└── package.json
```

---

## API surface (BFF)

The browser calls same-origin routes; all model and data work happens server-side in the same deployment.

| Route | Role |
|-------|------|
| `GET /api/dashboard-data` | Serves the PPO backtest from Postgres, computing it when prices changed |
| `GET /api/health` | Policy self-test plus Postgres reachability and bar count |
| `POST /api/predict` | PPO inference for one 11-dim observation |
| `GET /api/market-data` | Daily closes for the replay and analytics, from Postgres |

`POST /api/predict` takes `{ "observation": [cash, ...5 share counts, ...5 prices] }` and returns `raw_action` (policy logits), `allocations` (softmax weights), and the critic `value`. Shares, prices and outputs follow the app's ticker order: AAPL, MSFT, GOOGL, AMZN, NVDA.

---

## Data sources

| Source | When used |
|--------|-----------|
| **Neon Postgres** | Serves every dashboard request once the tables are populated |
| **Local Yahoo CSV** | `data/market/prices.csv` after `npm run data:refresh` — full OHLCV, for local work |
| **Bundled sp500.csv** | `data/sp500.csv`, committed Yahoo Finance closes, 2015–2024 — the default seed |
| **Remote sp500.csv** | `MARKET_DATA_SP500_CSV_URL`, only if neither file is on disk |

### Daily refresh

Vercel Schedules calls the private function `/api/refresh-market-data` on weekdays at 17:30 New York time, and it replaces `market_bars` in one transaction.

- **Yahoo Finance, adjusted closes** — the same source and adjustment the policy was trained on
- **Five requests a day**, no API key, whatever the traffic — visitors only ever read Postgres
- **Full history every time** — a dividend rescales every earlier price, so appending days to an old download would leave a false jump
- **All or nothing** — if Yahoo is unavailable or the download looks wrong, the previous bars stay, and a second run tries again four hours later
- **No lost days** — if Yahoo blanks a day that is already stored, the stored bar is kept, rescaled to the new adjustment

### Persistence

Opening the dashboard calls `GET /api/dashboard-data`, which:

1. seeds `market_bars` from the CSV if the table is empty;
2. looks for a `backtest_runs` row whose fingerprint matches the current model checkpoint, starting cash, transaction cost, and exact prices;
3. runs the PPO backtest and stores its curve in `backtest_points` only when no such run exists.

So the first visit after a refresh runs the backtest once; later visits are a few queries and no model work. A stored curve round-trips bit-for-bit — the served equity history is identical to a freshly computed one.

| Table | Contents |
|-------|----------|
| `market_bars` | Daily OHLCV, one row per (ticker, date) |
| `backtest_runs` | One row per backtest: fingerprint, model SHA, final values, allocation |
| `backtest_points` | Agent and benchmark equity, one row per trading day |

### Reading the performance numbers

- The policy was trained on 2015-01-02 to 2022-12-28. Only the **Unseen** range is a fair test: it restarts the agent and buy & hold with equal cash on the first day after the split. In the notebook's test window (to 2024-12-31) the agent trails buy & hold.
- The backtest charges 0.1% on every buy and sell. The training environment charged it on the net cash flow, which made rebalancing almost free; `feeBasis: "net"` reproduces that.

Universe: **AAPL · MSFT · GOOGL · AMZN · NVDA** (see `src/lib/constants.ts`).

---

## Disclaimer

This project is a **research and paper-trading demonstration**. PPO outputs, simulated rebalances, and dashboard signals are **not investment advice** and do not constitute live trading instructions. Always validate models, data, and guardrails before any real capital deployment.

---

## Author

**Sidnei Alves de Almeida** — [@sidnei-almeida](https://github.com/sidnei-almeida)
