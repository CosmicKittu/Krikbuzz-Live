# Krikbuzz Live: System Architecture

This document explains how the system fits together. [`agent.md`](./agent.md) holds the full rules and the API contract. If the two disagree, `agent.md` wins, and this file should be fixed.

## 1. Goals, in priority order

1. Every ball reaches every connected fan within 1 second, in order, with none missed after a reconnect.
2. The scorecard is correct to the ball.
3. The AI never states a number that is not in our data, and never delays the feed.

## 2. Overview

One Node.js process serves the API, the WebSocket hub and the simulator. MongoDB is the only source of truth. Redis is optional and only needed to run more than one server instance.

```mermaid
flowchart TB
    Client["React client"] -->|"HTTPS /api"| Proxy["Reverse proxy: TLS, static files"]
    Client <-->|"WSS /ws"| Proxy

    subgraph Node["Node.js process"]
        API["Express routes"] --> Services["Services"]
        Hub["WebSocket hub"]
        Bus["Bus: in-memory or Redis"]
        Sim["Simulator runner"] --> Engine["engine.js + shared/scoring.js"]
        Tasks["Async tasks: commentary, scoring, summaries"]
        LLM["ai/llm.js"]
    end

    Proxy --> API
    Proxy <--> Hub
    Sim -->|"1. save ball"| DB[("MongoDB")]
    Sim -->|"2. publish"| Bus
    Sim -->|"3. start, not awaited"| Tasks
    Tasks --> Bus
    Tasks --> DB
    Tasks --> LLM
    Services --> DB
    Services --> Bus
    Services --> LLM
    Bus --> Hub
    Hub -->|"replay reads"| DB
    LLM --> Provider["Gemini or Groq"]
    Bus -.->|"optional scale-out"| Redis[("Redis")]
```

| Component | Responsibility |
|---|---|
| `shared/` | Pure scoring and bucket logic, used by server and client |
| Routes and services | Routes validate and respond; services hold the business logic |
| Simulator | Generates balls, assigns `seq`, saves, then publishes. Runs in production too, because `demo` is always live |
| Hub | Connections, replay, fan-out, heartbeats and slow-client handling |
| Bus | One publish/subscribe interface with in-memory and Redis versions |
| `ai/` | Commentary, Ask the match, moderation and summaries, each with a fallback that needs no LLM |

## 3. Key decisions

| Decision | Reason |
|---|---|
| Plain `ws`, not Socket.IO | Contract tests connect with a plain WebSocket |
| `seq` continues from MongoDB, not a Redis counter | Lost or expired Redis data must never restart numbering |
| Save before broadcasting | A fan must never see a ball that replay cannot return |
| Chat and predictions are sent over HTTP | The contract needs real status codes (201, 409, 422, 429) |
| Redis is optional | One process is enough for the 50-client target |
| One scoring function, `applyBall` | Server and client totals cannot drift apart |

## 4. Live ball flow

1. The engine generates the next ball from the current state.
2. The runner assigns `seq = lastSeq + 1` and saves the ball to MongoDB.
3. The runner publishes the ball, and the hub serialises it once and sends it to every client on that match.
4. Commentary, prediction scoring and summaries start without being awaited, and publish their own messages later.

Balls are 2.5 seconds apart by default and never pause. On startup, state is rebuilt from stored balls. Only one simulator runs per match; with Redis this needs an expiring lock.

## 5. Reconnect and replay

A plain "query, then subscribe" loses balls that arrive in between, so the hub buffers first.

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Hub
    participant M as MongoDB
    C->>H: connect /ws?matchId=demo&since=142
    H->>H: register client in buffering mode
    H->>M: find balls with seq > 142
    Note over H: ball 146 arrives and is queued
    M-->>H: 143 to 146
    H-->>C: 143, 144, 145, 146
    H->>H: flush queue, skip 146 (already sent)
    H->>H: switch client to live
    H-->>C: 147, 148, ...
```

The client loads the match snapshot, then connects with `since=lastSeq`. It ignores any `seq` it has seen, fills gaps from `/balls?since=`, and reconnects with backoff and jitter. A client whose send buffer grows too large is closed so it can reconnect; the hub never silently drops balls.

If `since` is older than the oldest stored ball, replay starts at the oldest one. `/balls` reports `oldestSeq`, so clients can detect this and reload the snapshot.

## 6. API and data

`agent.md` section 5 defines the endpoints and WebSocket messages, and section 6 the fields and indexes. They are not repeated here, so they cannot drift.

| Collection | Holds | Unique key |
|---|---|---|
| `users` | Accounts and roles | `email` |
| `matches` | Teams, status, `cycle`, `lastSeq` | `matchId` |
| `balls` | Every ball, with the score after it | `matchId, seq` |
| `predictions` | One bucket per fan per over | `matchId, cycle, innings, over, userId` |
| `chatmessages` | Approved messages only | none |

The scorecard is derived from balls through `applyBall`, so there is no scorecard collection to keep in sync. The leaderboard sums prediction points for the current cycle.

## 7. Predictions

Fans pick `0-5`, `6-10` or `11+` for the next over. The server locks an over when its first ball is generated. The unique index stops duplicates, and a second lock check after inserting closes the race. Scoring sets points rather than adding them, so it is safe to re-run.

## 8. AI

```mermaid
flowchart LR
    Q["Question"] --> R["LLM or keywords pick a query"]
    R --> V["zod validates it"]
    V -->|"valid"| D["Our code computes the answer from stored balls"]
    V -->|"unsupported"| N["Say the data cannot answer it"]
    D --> P["LLM may phrase the result"]
    P --> K["Number check"]
    K -->|"match"| A["Answer"]
    K -->|"mismatch"| T["Template answer"]
```

- **Commentary:** a template line is always available. The LLM is called only while fans are connected.
- **Chat moderation:** rate limit, local blocklist, then the LLM with a 2 second timeout. Blocked messages are never saved or broadcast.

## 9. Client

- **Stack:** React, Vite, React Router and Tailwind, designed for a 360 px wide phone first.
- **Theme:** Midnight Navy, with deep navy surfaces and high-contrast accents that meet WCAG AA.
- **Match page:** sticky score, ball feed, scorecard, predictions, leaderboard, chat and Ask the match. Phones use tabs; wide screens show panes side by side.
- **State:** `useMatchSocket` owns live state, so a new ball does not re-render unrelated views.

## 10. Security

JWT bearer tokens, bcrypt hashes and server-side role checks. Zod validates all input before any query. Helmet, restricted CORS, a 10 kB body limit and rate limits apply. Behind the reverse proxy, set Express `trust proxy` to the exact number of proxies, or every fan will share one IP rate limit.

## 11. Deployment

Docker Compose on an always-on VPS:

| Service | Role | Exposure |
|---|---|---|
| `proxy` | TLS, built client files, forwards `/api` and `/ws` | 80, 443 |
| `server` | API, hub and simulator | 4000, internal |
| `mongo` | Data, with a volume and backups | internal |
| `redis` | Only when running several server instances | internal |

The proxy must allow WebSocket upgrades, with an idle timeout above the 30 second ping. Secrets come from environment variables.

## 12. Scaling

One process doing all the fan-out is the first limit, followed by replay reads during a reconnect storm. The fixes, in order: cache recent balls in memory, run more hub instances behind the Redis bus, then move the simulator into its own process. Chat rate limits must also move to Redis once there are several instances.

## 13. Later, once the core works

- Top-down stadium visualizer and wagon wheel. Both need shot coordinates added to the ball model.
- Offline PWA scorecard.

Not planned: point wagers, live odds, wallets and refresh tokens.
