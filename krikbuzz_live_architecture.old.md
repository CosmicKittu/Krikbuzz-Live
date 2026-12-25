# Krikbuzz Live — Detailed System Architecture

## 1. Executive Overview

**Krikbuzz Live** is a real-time cricket companion and live-broadcast web application built on a **MERN + WebSocket + Redis** hybrid architecture. It combines low-latency ball-by-ball score streaming with an interactive top-down stadium visualizer, rich scorecard analytics, points-based live predictions, an AI-moderated fan chat, and a hallucination-free **"Ask Krikbuzz AI"** statistical assistant.

The system separates **stateless transactional workloads** (authentication, historical scorecards, match discovery, and prediction settlement over REST) from **high-frequency, stateful real-time fan-out** (live score ticks, stadium ball animations, chat streams, and prediction odds over WebSockets backed by Redis Pub/Sub).

### Core Architectural Goals

- **Low-Latency Live Delivery:** Stream ball-by-ball events, commentary, and stadium coordinates from ingestion to connected clients with minimal overhead.
- **Resilient State Recovery:** Guarantee zero missed balls or broken stadium states across mobile network drops and browser tab switches using a sequence-based reconnection protocol.
- **Broadcast-Grade UI Consistency:** Deliver a mobile-first **Midnight Navy** design system that scales seamlessly to wide desktop broadcast dashboards.
- **Hallucination-Free AI Statistics:** Ground every natural-language answer from "Ask Krikbuzz AI" in deterministic database aggregations before generating prose.
- **High-Traffic Protection:** Absorb sudden concurrency spikes during wickets, last-over chases, and major fixtures via Redis-backed rate limiting and pub/sub fan-out.

---

## 2. Technology Stack & Architectural Decisions

| Layer | Technology | Primary Responsibility |
| :--- | :--- | :--- |
| **Frontend** | React (Vite) + Tailwind CSS | Mobile-first SPA, desktop broadcast layouts, top-down stadium visualizer, interactive charts |
| **Backend API** | Node.js + Express.js | RESTful APIs for auth, historical scorecards, user profiles, predictions, and AI endpoints |
| **Real-Time Engine** | WebSockets + Redis Pub/Sub | Bi-directional live score streaming, stadium event sync, live fan chat, horizontal fan-out |
| **Primary Database** | MongoDB | Persistent storage for users, match metadata, ball-by-ball event logs, scorecards, predictions |
| **Cache & Broker** | Redis | Pub/Sub message bus, live match state cache, event replay buffer, leaderboards, rate limiting |
| **AI & NLP Layer** | Custom AI Assistant + Moderation Pipeline | Grounded statistical query execution ("Ask Krikbuzz AI") and automated fan chat moderation |
| **Dev/Test Ingestion** | Node.js Match Simulator | Emits realistic ball-by-ball live match feeds during development and load testing |
| **Deployment** | Docker + Docker Compose on VPS | Containerized multi-service deployment with isolated networks and persistent volumes |

### Key Architectural Decision Records (ADRs)

1. **MERN + WebSocket Hybrid over Pure Polling:** REST handles cacheable, request-response workflows (user profiles, historical scorecards, match lists), while persistent WebSocket connections eliminate polling overhead for sub-second ball updates and fan chat.
2. **Redis Pub/Sub as the Real-Time Backbone:** Decoupling the ingestion layer (live feed or Node.js Simulator) from WebSocket delivery via Redis Pub/Sub allows multiple Node.js instances to broadcast the same match room events without sticky in-memory coupling.
3. **Sequence-Numbered Event Protocol:** Every live ball event carries a monotonically increasing per-match sequence number (`seq`). Clients track their last acknowledged `seq` so reconnections fetch only missed deltas rather than reloading the entire match payload.
4. **Deterministic Stat Grounding for AI:** Rather than relying on LLM parametric memory for cricket numbers, "Ask Krikbuzz AI" translates user intent into structured database aggregations and synthesizes text strictly from the returned verified result set.

---

## 3. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Clients["Client Layer (React + Vite + Tailwind CSS)"]
        Mobile["Mobile-First Web Client"]
        Desktop["Desktop Broadcast Dashboard"]
    end

    subgraph Edge["VPS Edge / Reverse Proxy"]
        Proxy["Reverse Proxy (TLS Termination, HTTP & WS Routing)"]
    end

    subgraph App["Application Layer (Node.js + Express)"]
        REST["Express REST API Service"]
        WS["WebSocket Gateway"]
        Pred["Prediction & Leaderboard Engine"]
        Mod["AI Chat Moderation Service"]
        AskAI["Ask Krikbuzz AI Service"]
    end

    subgraph Ingestion["Live Data Ingestion"]
        Sim["Node.js Match Simulator / Live Feed Worker"]
    end

    subgraph Memory["In-Memory Layer (Redis)"]
        PubSub["Redis Pub/Sub Channels"]
        StateCache["Live Match State Cache & Replay Buffer"]
        RateLimit["Rate Limiter & Live Leaderboards"]
    end

    subgraph Storage["Persistence Layer (MongoDB)"]
        DB["MongoDB (Users, Matches, Ball Events, Scorecards, Predictions)"]
    end

    Mobile -->|HTTPS / WSS| Proxy
    Desktop -->|HTTPS / WSS| Proxy

    Proxy -->|"/api/*"| REST
    Proxy -->|"/ws"| WS

    Sim -->|"1. Persist Ball Event"| DB
    Sim -->|"2. Update Snapshot & Publish"| PubSub
    Sim -->|"2b. Append Seq Buffer"| StateCache

    PubSub -->|"Fan-Out Events"| WS
    WS -->|"Read Catch-Up Deltas"| StateCache
    WS -->|"Chat Messages"| Mod
    Mod -->|"Check Quota"| RateLimit
    Mod -->|"Approved Message"| PubSub

    REST -->|"Read / Write"| DB
    REST -->|"Cache & Rate Check"| StateCache
    REST -->|"Submit Predictions"| Pred
    Pred -->|"Persist & Score"| DB
    Pred -->|"Update Rank"| RateLimit

    REST -->|"Stat Queries"| AskAI
    AskAI -->|"Structured Aggregation"| DB
```

### Component Responsibilities

- **Reverse Proxy:** Terminates TLS, serves the compiled Vite/React static bundle, forwards `/api/*` requests to Express, and upgrades `/ws` connections to the WebSocket Gateway.
- **Express REST API:** Handles JWT authentication, match discovery, historical scorecards, wagon-wheel datasets, prediction submissions, and Ask Krikbuzz AI requests.
- **WebSocket Gateway:** Manages room subscriptions (`match:<matchId>`, `chat:<matchId>`), heartbeats, sequence-based delta replay, and outbound event broadcasts.
- **Node.js Match Simulator:** Generates realistic ball-by-ball payloads (runs, extras, wickets, pitch/field coordinates, commentary text) and feeds them through the exact same ingestion pipeline used by live data feeds.
- **Redis:** Serves four distinct roles—Pub/Sub event fan-out, hot match-state caching, bounded sequence replay buffers, and sliding-window rate limiting.
- **MongoDB:** Acts as the system of record for users, match schedules, full ball-by-ball event logs, aggregated scorecards, prediction ledgers, and moderated chat archives.

---

## 4. Real-Time Score Streaming & Reconnection Protocol

### 4.1 Live Ball-by-Ball Event Pipeline

1. **Event Generation / Ingestion:** The Node.js Simulator (or external feed adapter) produces a normalized ball event containing `matchId`, `innings`, `over`, `ball`, `runs`, `extras`, `wicket`, `fieldCoords` (for the stadium visualizer), and `commentary`.
2. **Sequence Assignment & Persistence:** The ingestion worker atomically increments `match:<matchId>:seq` in Redis, writes the immutable event to MongoDB's `ball_events` collection, and updates the denormalized live match snapshot in Redis.
3. **Replay Buffer Append:** The serialized event is pushed into a bounded Redis Sorted Set (`match:<matchId>:buffer`) scored by `seq` so recently disconnected clients can catch up without hitting MongoDB.
4. **Pub/Sub Fan-Out:** The worker publishes the event to `channel:match:<matchId>`. Every WebSocket Gateway instance subscribed to that room receives the message and broadcasts it to all connected clients in that match room.
5. **Prediction Trigger:** If the event marks the end of an over or a wicket/boundary milestone, the Prediction Engine evaluates open user predictions and publishes leaderboard updates.

### 4.2 Sequence-Based Reconnection Protocol

Mobile users frequently experience network handoffs or background tab suspensions. To prevent skipped balls, duplicate runs, or desynchronized stadium animations, clients enforce ordered sequence tracking.

```mermaid
sequenceDiagram
    participant Client as React Client
    participant WS as WebSocket Gateway
    participant Redis as Redis State & Buffer
    participant Mongo as MongoDB

    Note over Client,WS: Normal Live Streaming
    WS-->>Client: event (seq: 142, runs: 4, coords)
    Client->>Client: Update UI & set lastAckSeq = 142

    Note over Client,WS: Network Drop / Tab Backgrounded
    Note over Redis: Events 143, 144, 145 occur while offline

    Client->>WS: Reconnect + subscribe (matchId, lastAckSeq: 142)
    WS->>Redis: Fetch buffer where seq > 142

    alt Gap within Redis buffer window (e.g. <= 100 events)
        Redis-->>WS: Return ordered events [143, 144, 145]
        WS-->>Client: delta_sync ([143, 144, 145])
        Client->>Client: Apply in order & set lastAckSeq = 145
    else Gap exceeds buffer window
        WS->>Redis: Fetch latest match snapshot
        WS->>Mongo: Fallback if snapshot expired
        WS-->>Client: full_snapshot (state, currentSeq: 260)
        Client->>Client: Hydrate state & set lastAckSeq = 260
    end

    WS-->>Client: Resume live stream (seq: 146 / 261...)
```

### Client-Side Ordering Rules

- **In-Order Delivery:** If `incoming.seq === lastAckSeq + 1`, apply immediately and animate the stadium visualizer.
- **Duplicate Suppression:** If `incoming.seq <= lastAckSeq`, discard silently.
- **Gap Detection:** If `incoming.seq > lastAckSeq + 1`, buffer the out-of-order frame briefly and emit a `sync_request(matchId, lastAckSeq)` to fill the missing range before rendering.

---

## 5. Backend Architecture & API Contracts

### 5.1 Modular Service Layout

```text
server/
├── src/
│   ├── config/          # Env validation, MongoDB & Redis clients
│   ├── middleware/      # JWT auth, Redis rate limiters, error handler
│   ├── modules/
│   │   ├── auth/        # Registration, login, token refresh, profile
│   │   ├── matches/     # Live/upcoming discovery, match metadata
│   │   ├── scorecard/   # Innings breakdown, player stats, wagon wheels
│   │   ├── predictions/ # Over/match predictions, scoring, leaderboards
│   │   ├── chat/        # Fan Zone history, AI moderation pipeline
│   │   └── ai/          # Ask Krikbuzz AI intent parser & stat grounder
│   ├── realtime/        # WebSocket gateway, room manager, seq replay
│   └── simulator/       # Node.js live match event simulator
└── server.js            # HTTP + WS bootstrap & graceful shutdown
```

### 5.2 REST API Contract

| Domain | Method & Endpoint | Purpose | Auth |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /api/auth/register` | Create user account and issue JWT | Public |
| **Auth** | `POST /api/auth/login` | Authenticate user and return access/refresh tokens | Public |
| **Auth** | `GET /api/auth/me` | Fetch authenticated user profile & points balance | Bearer JWT |
| **Matches** | `GET /api/matches` | List live, upcoming, and completed matches (filterable by status) | Public |
| **Matches** | `GET /api/matches/:matchId` | Fetch match summary, current snapshot, and active `seq` | Public |
| **Scorecard** | `GET /api/matches/:matchId/scorecard` | Full batting, bowling, fall-of-wickets, and partnerships | Public |
| **Analytics** | `GET /api/matches/:matchId/analytics` | Wagon-wheel shot coordinates, Manhattan, and Worm chart series | Public |
| **Predictions** | `GET /api/matches/:matchId/predictions/active` | Fetch open prediction markets (e.g., next-over runs/wicket) | Bearer JWT |
| **Predictions** | `POST /api/matches/:matchId/predictions` | Submit a points-based user prediction before lock window | Bearer JWT |
| **Predictions** | `GET /api/matches/:matchId/leaderboard` | Retrieve top-ranked predictors and current user rank | Public / JWT |
| **Fan Chat** | `GET /api/matches/:matchId/chat/history` | Load recent approved fan chat messages before WS attach | Public |
| **Ask AI** | `POST /api/ai/query` | Submit natural-language cricket stat query to Ask Krikbuzz AI | Bearer JWT |

### 5.3 WebSocket Event Contract

| Direction | Event Name | Payload Summary | Notes |
| :--- | :--- | :--- | :--- |
| **Client -> Server** | `match:subscribe` | `{ matchId, lastAckSeq? }` | Joins match room; triggers delta sync if `lastAckSeq` provided |
| **Client -> Server** | `match:unsubscribe` | `{ matchId }` | Leaves match and chat rooms cleanly |
| **Client -> Server** | `chat:send` | `{ matchId, text, clientMsgId }` | Routed through Redis rate limiter and AI moderation |
| **Client -> Server** | `ping` | `{ ts }` | Connection liveness heartbeat |
| **Server -> Client** | `match:ball_event` | `{ matchId, seq, over, ball, runs, wicket, fieldCoords, commentary }` | Drives live scoreboard and stadium visualizer |
| **Server -> Client** | `match:delta_sync` | `{ matchId, events: [...] }` | Ordered catch-up array for sequence recovery |
| **Server -> Client** | `match:full_snapshot` | `{ matchId, seq, score, batsmen, bowler, recentOvers }` | Fallback state hydration when gap exceeds buffer |
| **Server -> Client** | `prediction:update` | `{ matchId, marketId, status, votingOdds, settledResult? }` | Real-time prediction odds and settlement notifications |
| **Server -> Client** | `chat:message` | `{ matchId, msgId, user, text, timestamp }` | Broadcast only after passing AI moderation |
| **Server -> Client** | `chat:rejected` | `{ clientMsgId, reason }` | Private feedback for rate-limited or moderated messages |

---

## 6. Data Architecture (MongoDB & Redis)

### 6.1 MongoDB Collections & Indexing

| Collection | Core Document Fields | Primary Indexes |
| :--- | :--- | :--- |
| **`users`** | `_id`, `username`, `email`, `passwordHash`, `totalPoints`, `stats`, `createdAt` | `{ email: 1 }` (unique), `{ username: 1 }` (unique) |
| **`matches`** | `_id`, `title`, `teams[]`, `venue`, `status`, `format`, `currentInnings`, `latestSeq`, `startTime` | `{ status: 1, startTime: -1 }` |
| **`ball_events`** | `_id`, `matchId`, `seq`, `innings`, `over`, `ball`, `batterId`, `bowlerId`, `runs`, `extras`, `wicket`, `shotCoords { x, y, zone }`, `commentary`, `ts` | `{ matchId: 1, seq: 1 }` (unique), `{ matchId: 1, innings: 1, over: 1, ball: 1 }`, `{ batterId: 1, matchId: 1 }` |
| **`scorecards`** | `_id`, `matchId`, `innings[]` (batting rows, bowling rows, extras, fall of wickets, partnerships), `updatedAt` | `{ matchId: 1 }` (unique) |
| **`predictions`** | `_id`, `matchId`, `marketId`, `userId`, `choice`, `wagerPoints`, `status` (`open`/`won`/`lost`), `payoutPoints`, `createdAt` | `{ matchId: 1, marketId: 1, userId: 1 }` (unique), `{ userId: 1, createdAt: -1 }` |
| **`chat_messages`** | `_id`, `matchId`, `userId`, `username`, `text`, `moderationStatus`, `moderationScore`, `createdAt` | `{ matchId: 1, createdAt: -1 }` |

### 6.2 Redis Keyspace & Data Structures

| Key Pattern | Redis Type | TTL / Bounds | Purpose |
| :--- | :--- | :--- | :--- |
| `match:<id>:seq` | String (Counter) | Match duration + 24h | Atomic sequence generator per match |
| `match:<id>:snapshot` | Hash / JSON String | Match duration + 24h | Fast-read current score, active batters, bowler, run rate |
| `match:<id>:buffer` | Sorted Set (score = `seq`) | Bounded to last 100 events | Zero-DB delta replay for reconnecting WebSocket clients |
| `channel:match:<id>` | Pub/Sub Channel | Ephemeral | Broadcasts ball events and prediction updates across nodes |
| `channel:chat:<id>` | Pub/Sub Channel | Ephemeral | Broadcasts approved fan chat messages across nodes |
| `leaderboard:match:<id>` | Sorted Set (score = points) | 7 days | O(log N) live leaderboard ranking for Predictions Hub |
| `rl:chat:<userId>` | String / Sorted Set | Sliding window (e.g., 10s) | Enforces fan chat rate limits during peak match spikes |
| `rl:ai:<userId>` | String / Sorted Set | Sliding window (e.g., 60s) | Protects Ask Krikbuzz AI endpoints from abuse |

---

## 7. AI Architecture: Stat Grounding & Chat Moderation

### 7.1 "Ask Krikbuzz AI" — Deterministic Stat Grounding Pattern

To prevent fabricated strike rates, miscounted boundaries, or outdated scores, **Ask Krikbuzz AI** never answers statistical questions directly from LLM weights. Every query passes through a strict database-grounding pipeline:

```mermaid
flowchart LR
    Q["User Natural Language Query"] --> Parse["Intent & Entity Extractor (Player, Match, Metric, Timeframe)"]
    Parse --> Validate["Query Schema Validator (Read-Only Allowlist)"]
    Validate -->|"Valid Query Spec"| Agg["Deterministic Aggregation Builder (MongoDB / Structured Stat Query)"]
    Agg --> DB["MongoDB (ball_events & scorecards)"]
    DB --> Results["Verified Stat Result Set"]
    Results --> Synth["AI Response Synthesizer (Strict Grounding Prompt)"]
    Synth --> Out["Verified Answer + Cited Stat Breakdown"]
    Validate -->|"Unsupported / Ambiguous"| Fallback["Clarification or Scope-Limit Response"]
```

- **Read-Only Safety:** The query builder only generates whitelisted read-only aggregations (e.g., runs by phase, strike rate vs. spin/pace, boundary percentages, head-to-head matchups). Arbitrary query execution is disallowed.
- **Zero-Data Handling:** If the database returns an empty result set (e.g., a player has not batted in the match yet), the synthesizer explicitly reports that no recorded data exists rather than estimating.

### 7.2 Fan Chat AI Moderation Pipeline

During wickets or final-over finishes, fan chat volume spikes sharply. Moderation is structured in tiered stages to keep latency low and costs bounded:

1. **Redis Rate Limit Gate:** Rejects rapid-fire spam before touching any compute or AI service.
2. **Fast Pre-Filter:** Strips malformed payloads, enforces character limits, and blocks known spam/profanity patterns synchronously.
3. **AI Moderation Check:** Evaluates remaining text for toxicity, harassment, hate speech, or coordinated spam.
4. **Action & Broadcast:** Approved messages are published to `channel:chat:<matchId>` and asynchronously persisted to MongoDB. Flagged messages return a private `chat:rejected` event to the sender and are never broadcast to the room.

---

## 8. Frontend Architecture & UI/UX Design System

### 8.1 Midnight Navy Design System & Responsive Strategy

- **Visual Theme:** **Midnight Navy** dark-mode palette modeled after live sports television graphics—deep navy surfaces for sustained readability paired with high-contrast vibrant accents for live status badges, 4s/6s boundaries, wickets, and active odds.
- **Responsive Layout Strategy:**
  - **Mobile-First Viewports:** Single-column stacked layout with sticky live score header, compact top-down stadium canvas, and bottom/tab navigation across the five core screens.
  - **Desktop Broadcast View:** Multi-pane widescreen dashboard placing the live stadium visualizer and score ticker alongside live commentary, prediction cards, or moderated fan chat without forcing tab switches.

### 8.2 Five-Screen Application Structure

| Screen | Core Components & Functionality | Primary Data Source |
| :--- | :--- | :--- |
| **1. Live Match & Home Dashboard** | Match discovery cards, live status tags, trending games, **Top-Down Stadium Visualizer**, live scoreboard header, and ball-by-ball commentary stream | REST (`GET /matches`) + WS (`match:ball_event`) |
| **2. Detailed Scorecard & Analytics** | Full innings batting/bowling tables, strike rates, economy rates, fall of wickets, interactive **Wagon Wheels**, and match progression charts | REST (`GET /scorecard`, `GET /analytics`) + live incremental updates |
| **3. Predictions Hub** | Gamified next-over and match prediction cards, live voting odds overlays, user points wallet, and real-time leaderboard rankings | REST (`POST /predictions`, `GET /leaderboard`) + WS (`prediction:update`) |
| **4. Fan Zone (Moderated Chat)** | Real-time match chat feed, reaction bursts, rate-limit feedback indicators, and AI-moderated message stream | REST (`GET /chat/history`) + WS (`chat:send`, `chat:message`) |
| **5. Ask Krikbuzz AI Workspace** | Dedicated conversational interface for natural-language stat inquiries with structured stat cards and follow-up prompt chips | REST (`POST /ai/query`) |

### 8.3 Interactive Top-Down Stadium Visualizer

- **Rendering Engine:** Lightweight SVG or HTML5 Canvas layer representing the pitch, 30-yard circle, boundary rope, and fielding zones.
- **Event-Driven Animation:** Consumes `fieldCoords` from `match:ball_event` frames to animate ball trajectory from pitch to outfield, highlight boundary arcs (4s/6s), and flash wicket indicators.
- **State Isolation:** Live WebSocket ticks update a dedicated real-time store (isolated from static scorecard/profile queries) so frequent ball and chat updates never trigger unnecessary re-renders of heavy analytics tables.

---

## 9. Security, Rate Limiting & Scalability

### Security Controls

- **Authentication:** Short-lived JWT access tokens + HTTP-only refresh tokens for REST endpoints. WebSocket connections authenticate during the upgrade handshake (validating JWT before subscribing to private/write actions like `chat:send`).
- **Input Validation:** Strict schema validation on all REST bodies and WebSocket frames to block injection attacks, oversized chat payloads, and invalid prediction wagers.
- **Prediction Integrity:** Server-side timestamps and match-state locks prevent late prediction submissions after a ball is bowled or an over closes.

### Traffic Spike & Scalability Controls

- **Tiered Rate Limiting (Redis):** Independent sliding-window limits for general REST endpoints, Fan Chat submissions, and Ask Krikbuzz AI queries.
- **WebSocket Connection Hygiene:** Heartbeat `ping`/`pong` timers evict zombie connections; outbound message queues drop stale non-critical frames under extreme backpressure while preserving sequence integrity.
- **Horizontal Scaling Path:** Because live state and pub/sub routing live in Redis rather than Node.js process memory, the backend can scale from a single VPS container to multiple Node.js replicas behind the reverse proxy without changing application logic.

---

## 10. Deployment & DevOps Architecture (Docker & VPS)

Krikbuzz Live is packaged with **Docker** and orchestrated via **Docker Compose** on a **Virtual Private Server (VPS)**, ensuring parity between local development (with the Node.js Simulator) and production.

```mermaid
flowchart TB
    Internet["Internet Users (HTTPS / WSS)"] --> ReverseProxy["Nginx / Reverse Proxy Container"]

    subgraph VPS["VPS Host (Docker Compose Network)"]
        ReverseProxy --> Frontend["Frontend Container (Vite Static Build)"]
        ReverseProxy --> Backend["Backend Container (Node.js + Express + WS)"]
        Simulator["Match Simulator Container (Dev / Staging Profile)"] --> Redis
        Simulator --> Mongo
        Backend --> Redis["Redis Container (Pub/Sub + Cache + Rate Limit)"]
        Backend --> Mongo["MongoDB Container (Primary Data Store)"]
    end

    Mongo --- VolMongo["Persistent Volume: mongo_data"]
    Redis --- VolRedis["Persistent Volume: redis_data"]
```

### Docker Compose Service Topology

| Service | Base Runtime | Exposed Port (Internal) | Persistence / Profile |
| :--- | :--- | :--- | :--- |
| **`proxy`** | Reverse Proxy (TLS) | `80`, `443` (Public) | TLS certificates volume |
| **`frontend`** | Node build -> Static Web Server | `3000` (Internal) | Stateless build artifact |
| **`backend`** | Node.js (Express + WebSockets) | `5000` (Internal) | Stateless; connects to `mongo` & `redis` |
| **`simulator`** | Node.js Worker | None | Enabled via `dev`/`staging` Compose profile |
| **`redis`** | Redis Alpine | `6379` (Internal only) | `redis_data` volume (AOF enabled for leaderboards) |
| **`mongo`** | MongoDB | `27017` (Internal only) | `mongo_data` volume + scheduled backups |

### Operational Practices

- **Network Isolation:** Only the reverse proxy exposes public ports (`80`/`443`). MongoDB, Redis, and the Node.js backend communicate strictly over an internal Docker bridge network.
- **Health Checks & Restarts:** Every container defines Docker `HEALTHCHECK` probes and `restart: unless-stopped` policies so transient crashes recover automatically.
- **Environment Management:** Secrets (JWT keys, MongoDB credentials, Redis password, AI API keys) are injected via `.env` files excluded from version control.
- **Observability:** Structured JSON logging across Express, WebSocket Gateway, and Moderation services, tracking active WebSocket connections, Redis Pub/Sub lag, reconnection catch-up rates, and AI query latency.
