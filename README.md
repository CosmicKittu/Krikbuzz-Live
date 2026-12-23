# Krikbuzz Live

A mobile-first, real-time cricket match centre featuring a live scoreboard, ball-by-ball feed, over predictions, leaderboard, moderated fan chat, and grounded AI match Q&A.

## Architecture

This repository uses npm workspaces (`Node.js 20+`, ES modules):

- `shared/` (`@krikbuzz/shared`): Pure scoring (`scoring.js`) and prediction bucket logic (`buckets.js`) shared by server and client.
- `server/` (`@krikbuzz/server`): Express API, Mongoose models, plain WebSocket hub (`/ws`), simulator engine/runner, and LLM gateway (`src/ai/llm.js`).
- `client/` (`@krikbuzz/client`): React 19, Vite, React Router, and Tailwind CSS mobile-first SPA.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your environment file from the template:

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

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run server (`:4000`) and Vite client (`:5173`) together |
| `npm run seed` | Upsert the admin user and `demo` match |
| `npm test` | Run unit and contract tests (Vitest + Supertest + `mongodb-memory-server`) |
| `npm run test:load` | Connect 50 WebSocket clients against `BASE_URL` |
| `npm run lint` | Run ESLint across all workspaces |
| `npm run build` | Build the production React client |

## Environment Variables

All environment variables are listed in [`.env.example`](./.env.example) and validated in `server/src/config.js`:

- `PORT` (default `4000`)
- `MONGODB_URI` (default `mongodb://127.0.0.1:27017/krikbuzz`)
- `JWT_SECRET` (min 16 characters; required in production)
- `CLIENT_ORIGIN` (default `http://localhost:5173`)
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` (used by `npm run seed`)
- `LLM_API_KEY` / `LLM_MODEL` (optional; server runs with template/keyword fallbacks when unset)
- `BALL_INTERVAL_MS` (default `2500`, must remain under `3000`)
- `DEMO_OVERS` (default `20`)
- `REDIS_URL` (optional, for multi-instance scale-out)

## Seeded Test Account

- **Admin:** `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env` (defaults to `admin@krikbuzz.live` / `changeme123` locally).
- **Fan:** Register via `POST /api/auth/signup`.
