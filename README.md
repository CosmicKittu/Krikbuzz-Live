# Krikbuzz Live

A mobile-first, real-time cricket match centre featuring a live scoreboard, ball-by-ball feed, over predictions, cycle leaderboard, moderated fan chat, and grounded AI match Q&A.

## Architecture

This repository uses npm workspaces (`Node.js 20+`, ES modules). See [`krikbuzz_live_architecture.md`](./krikbuzz_live_architecture.md) and [`agent.md`](./agent.md) for the full design and API contract.

- `shared/` (`@krikbuzz/shared`): Pure scoring (`scoring.js`) and prediction bucket logic (`buckets.js`) shared by server and client.
- `server/` (`@krikbuzz/server`): Express API, Mongoose models + indexes (`src/models/`), plain WebSocket hub (`/ws`) with buffering-first replay, seeded match simulator (`src/simulator/`), and NVIDIA Nemotron / OpenAI-compatible LLM gateway (`src/ai/llm.js`).
- `client/` (`@krikbuzz/client`): React 19, Vite, React Router, and Tailwind CSS mobile-first SPA with a hand-drawn doodle theme (light, plus a chalkboard dark mode).

### Key Engineering Guarantees

- **Zero-drop live delivery & reconnect replay:** Clients connect to `/ws?matchId=<id>&since=<seq>`. The hub buffers live frames while replaying `seq > since` from MongoDB, deduplicates during flush, and switches to live mode. Messages are serialised once per broadcast.
- **Single source of truth for scoring:** Every total, strike rotation, extra, run rate, and scorecard row is computed strictly through `shared/scoring.js`.
- **Hallucination-free AI:** Commentary checks numbers and player names against the ball payload; Ask the Match maps questions to a fixed Zod-validated query allowlist executed against stored current-cycle balls and verifies every number before responding.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your environment file from the template (never commit `.env`):

   ```bash
   cp .env.example .env
   ```

3. Seed the admin user and `demo` match (requires MongoDB running at `MONGODB_URI`; safe to re-run):

   ```bash
   npm run seed
   ```

4. Start both server and client in development mode:

   ```bash
   npm run dev
   ```

   The server boots on `http://localhost:4000` (auto-starting the `demo` match simulator) and the Vite client on `http://localhost:5173`.

## Data sources

- The `demo` match is simulated and always live. Three `sample-*` matches (finished, live, upcoming) use invented players.
- **Dashboard:** sign in with the admin account and open `/admin` to add a match and score it ball by ball. Fans see each ball straight away, and the last ball can be undone.
- Real fixtures and results on the home page come from [TheSportsDB](https://www.thesportsdb.com/) through `GET /api/real-matches`, cached for 10 minutes. The free key has no live scores. Scores that disagree with the result text are hidden.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run server (`:4000`) and Vite client (`:5173`) together |
| `npm run seed` | Upsert the admin user and `demo` match (idempotent) |
| `npm test` | Run unit, model, AI, API contract, and 50-client realtime tests |
| `npm run test:load` | Run 50-client WebSocket fan-out latency test against `BASE_URL` |
| `npm run lint` | Run ESLint across all workspaces |
| `npm run build` | Build the production React client |

## Environment Variables

All environment variables are listed in [`.env.example`](./.env.example) and validated in `server/src/config.js`:

- `PORT` (default `4000`)
- `MONGODB_URI` (default `mongodb://127.0.0.1:27017/krikbuzz`)
- `JWT_SECRET` (min 16 characters; required in production)
- `CLIENT_ORIGIN` (default `http://localhost:5173`)
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` (used by `npm run seed`)
- `LLM_API_KEY` (optional; server runs with deterministic templates/keyword routing when unset)
- `LLM_MODEL` (default `nvidia/nemotron-3.5-lightning-30b-a3b`)
- `LLM_BASE_URL` (default `https://integrate.api.nvidia.com/v1`)
- `BALL_INTERVAL_MS` (default `2500`; up to `60000` for a calmer local demo, but keep it under `3000` when deployed because the brief requires a ball every 3 seconds)
- `SPORTSDB_API_KEY` (default `123`, TheSportsDB's public free key; real fixtures and results on the home page)
- `DEMO_OVERS` (default `20`)
- `REDIS_URL` (optional, for multi-instance scale-out)
- `TRUST_PROXY_HOPS` (default `0`; number of reverse proxies in front of the server, used to find the client IP for rate limits)

## Deployment

[`render.yaml`](./render.yaml) deploys the API and the client to Render's free plan, with MongoDB Atlas as the database.

1. Create a free Atlas cluster and copy its connection string, with `/krikbuzz` as the database name.
2. Push this repository to GitHub, then choose **New > Blueprint** in Render and select it.
3. Fill in the values Render asks for. Choose a strong `ADMIN_PASSWORD`: it is only used when the admin is first created.
4. Check that `CLIENT_ORIGIN` and `VITE_API_BASE` match the URLs Render assigned (no trailing slash). If you change `VITE_API_BASE`, redeploy the client.
5. Free servers sleep after 15 minutes without traffic, which pauses the simulator. Point an uptime monitor at `/api/health` every 5 minutes.

## Seeded Test Account

- **Admin:** `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env` (defaults to `admin@krikbuzz.live` / `changeme123` locally).
- **Mock admin (local only):** `demo.admin@krikbuzz.live` / `demo-admin-123`, added by `npm run seed`. It is skipped in production and on any database that is not on this machine.
- **Fan:** Sign up via the UI or `POST /api/auth/signup`.
