# agent.md: Krikbuzz Live

Instructions for any coding agent or developer working in this repo. Read it fully before writing code.

Items marked **[contract]** come from the problem statement and are checked by external tests: never change them. Items marked **[decision]** are our own choices where the brief is silent. They can change, but update this file in the same commit.

## 1. What we are building

A mobile-first, real-time cricket match centre: live scoreboard, ball-by-ball feed, over predictions, leaderboard, fan chat, and "Ask the match" AI Q&A. A simulator keeps a match with id `demo` live forever.

Three properties matter most. When trade-offs appear, protect them in this order:

1. Every ball reaches every connected fan within 1 second, in order, with none missed after a reconnect.
2. The scorecard is correct to the ball.
3. The AI never states a number that is not in our data, and never delays the feed.

## 2. Stack

| Part | Choice |
|---|---|
| Database | MongoDB with Mongoose |
| API | Node.js 20+, Express, JavaScript (ES modules) |
| Realtime | `ws` on the same HTTP server, path `/ws` |
| Client | React with Vite, React Router, Tailwind CSS |
| Validation | `zod` on every request body, query and param |
| Auth | `jsonwebtoken`, `bcrypt` |
| LLM | One OpenAI-compatible provider behind `server/src/ai/llm.js` (default NVIDIA NIM Nemotron) **[decision]** |
| Tests | Vitest, Supertest, `mongodb-memory-server` |
| Scale-out (G1) | Redis pub/sub, optional |

Do not use Socket.IO. The contract tests connect with a plain WebSocket, and Socket.IO speaks its own protocol.

## 3. Repo layout

```
shared/            Pure code used by both server and client
  scoring.js       applyBall(state, ball) -> state, the only scoring logic
  buckets.js       bucketFor(runs), pointsFor(predicted, actual)
  insights.js      Performers, key moments, chase comparison and suggested questions, read from scoring state
server/
  src/
    index.js       Starts HTTP, WebSocket hub and simulator
    app.js         Express app, exported without listening so tests can use it
    config.js      Reads and validates env vars; nothing else touches process.env
    models/        User, Match, Ball, Prediction, ChatMessage, index.js (ensureIndexes)
    routes/        Thin: validate, call a service, respond
    services/      Business logic
    realtime/      hub.js (connections, replay, fan-out), bus.js (in-memory or Redis)
    simulator/     engine.js (pure ball generation), runner.js (timer, persistence)
    ai/            llm.js, verify.js, commentary.js, ask.js, moderation.js, summary.js
    middleware/    auth, requireAdmin, rateLimit, errorHandler
  scripts/seed.js  Creates the admin user and the demo match
  test/            unit/, contract/, load/
client/src/        pages/, components/, hooks/ (useMatchSocket.js), lib/api.js
```

## 4. Commands

Use npm workspaces and provide these root scripts:

```
npm run dev         server and client together
npm run seed        admin user, matches and a local-only mock admin (safe to re-run)
npm test            unit and contract tests
npm run test:load   50 WebSocket clients against BASE_URL
npm run lint
npm run build
```

Env vars, all listed in `.env.example`: `PORT`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `LLM_API_KEY`, `LLM_MODEL` (default `nvidia/nemotron-3.5-lightning-30b-a3b`), `LLM_BASE_URL` (default `https://integrate.api.nvidia.com/v1`), `BALL_INTERVAL_MS` (default 2500), `DEMO_OVERS` (default 20), `SPORTSDB_API_KEY` (default `123`), `REDIS_URL` (optional).

Never commit `.env` or any key. The server must start and work without `LLM_API_KEY`, using the fallbacks in section 10.

## 5. API contract

| Endpoint | Auth | Behaviour |
|---|---|---|
| `GET /api/health` | none | `{ "status": "ok" }` **[contract]** |
| `POST /api/auth/signup` `{email,password,name}` | none | `{ token, user }` **[contract]** |
| `POST /api/auth/login` `{email,password}` | none | `{ token, user }` **[contract]** |
| `GET /api/matches` | none | `{ matches: [...] }`, live first; each also has `scores`, `result` and `simulating` |
| `POST /api/matches` `{teams,oversPerInnings}` | admin | 201 `{ match }`; two teams of exactly 11, `matchId` is made from the short names **[decision]** |
| `POST /api/matches/:id/balls` `{bowler,type,runs,wicket}` | admin | 201 `{ ball, completed, result }`; 409 while the simulator runs or once the match is over **[decision]** |
| `GET /api/matches/:id` | none | Match, current scorecard and `lastSeq` **[decision]** |
| `GET /api/matches/:id/balls?since=<seq>` | none | `{ balls: [...] }`, every ball with `seq > since`, ascending **[contract]** |
| `POST /api/matches/:id/predictions` `{innings,over,bucket}` | fan | 201; bucket is `0-5`, `6-10` or `11+` **[contract]** |
| `GET /api/matches/:id/predictions/me` | fan | Current-cycle predictions for the signed-in user **[decision]** |
| `GET /api/matches/:id/leaderboard` | none | `{ leaderboard: [{ userId, name, points }] }`, highest first |
| `GET /api/matches/:id/chat` | none | Latest 50 messages **[decision]** |
| `POST /api/matches/:id/chat` `{text}` | fan | 201; 422 if moderated, 429 if rate limited **[contract]** |
| `POST /api/matches/:id/ask` `{question}` | fan | `{ answer }` **[contract]** |
| `GET /api/real-matches` | none | `{ available, stale, updatedAt, matches }`: real fixtures and results, two days either side of today **[decision]** |
| `POST /api/matches/:id/simulate` | admin | 401 without a token, 403 for a fan **[contract]** |
| `DELETE /api/matches/:id/balls/:seq` | admin | `{ removedSeq }`; undoes the latest ball, 409 if `seq` is not the latest **[decision]** |
| `DELETE /api/matches/:id/simulate` | admin | Stops the simulator **[decision]** |

Rules:

- `:id` is a string such as `demo`, not a Mongo ObjectId. Store it as `matchId`.
- Errors always look like `{ "error": { "code": "OVER_LOCKED", "message": "..." } }`.
- Statuses: 400 invalid input, 401 no or bad token, 403 wrong role, 404 unknown match, 409 conflict (duplicate email, duplicate prediction, locked over), 422 moderated chat, 429 rate limited.
- `/balls` never silently truncates. If a cap is ever needed, the response must say so.
- `/balls` also returns `oldestSeq`, the lowest `seq` still stored (null if there are none). If `since < oldestSeq - 1`, older balls were pruned and the client should reload the snapshot. **[decision]**
- `simulate` works with an empty body, and returns 200 without starting a second simulator if one is already running. **[decision]**

**Real matches [decision].** `services/realMatchesService.js` reads TheSportsDB (free key, 30 requests a minute, no live scores) and caches for 10 minutes. It is separate from the simulator and never touches the ball path. The provider sometimes swaps home and away scores, so scores are shown only when they agree with the result text. The free key is for development; an app-store release needs a paid plan.

### WebSocket `/ws?matchId=<id>&since=<seq>`

Every message is JSON with a `type`:

| type | Payload |
|---|---|
| `ball` | The full ball, with integer `seq` **[contract]** |
| `ball_removed` | `{ ballSeq }`, a ball undone by the scorer **[decision]** |
| `commentary` | `{ ballSeq, text }` |
| `chat` | `{ id, name, text, createdAt }` |
| `leaderboard` | `{ leaderboard }` |
| `prediction_window` | `{ innings, over }`, the over now open |
| `innings_summary` | `{ innings, summary, highlights }` |
| `viewers` | `{ count }`, open connections to this match on this server, sent when it changes **[decision]** |

Only `ball` messages carry a field called `seq`, so nothing else can be mistaken for a ball. Reading the feed needs no token. Chat and predictions are sent over HTTP and broadcast over the socket.

## 6. Data model

- **User**: `email` (unique, lowercased), `passwordHash`, `name`, `role` (`fan` or `admin`)
- **Match**: `matchId` (unique), `teams` with players, `status`, `oversPerInnings`, `cycle`, `lastSeq`, `removedSeqs`
- **Ball**: `matchId`, `seq`, `cycle`, `innings`, `over`, `ballInOver`, `legal`, `striker`, `nonStriker`, `bowler`, `runsBat`, `extras: { type, runs }`, `wicket: { kind, playerOut, fielder } | null`, `score` (snapshot after this ball), `commentary`, `ts`
- **Prediction**: `matchId`, `cycle`, `innings`, `over`, `userId`, `bucket`, `points` (null until scored), `createdAt`
- **ChatMessage**: `matchId`, `userId`, `name`, `text`, `createdAt`

Required unique indexes:

- User `{ email }`
- Match `{ matchId }`
- Ball `{ matchId, seq }`
- Prediction `{ matchId, cycle, innings, over, userId }`

Query indexes **[decision]**:

- Match `{ status, updatedAt: -1 }`
- Ball `{ matchId, cycle, seq }` (cycle rebuild, Ask the match, retention pruning)
- Ball `{ matchId, cycle, innings, over, seq }` (over lock check, over scoring, innings summary)
- Prediction `{ matchId, cycle, userId, points }` (covered current-cycle leaderboard & user picks)
- ChatMessage `{ matchId, createdAt: -1 }` (latest 50 chat messages)

**Cycles [decision].** The demo loops forever, so innings 1 over 1 happens many times. `cycle` counts the loops. `seq` keeps increasing across loops and restarts and **never resets**, otherwise reconnect replay breaks. The API resolves `{innings, over}` against the current cycle. As a result, innings 1 over 1 of a new cycle cannot be predicted, because it has already started when the cycle begins. We accept this.

`innings` and `over` are 1-based everywhere in the API. The UI shows cricket notation (`4.3`), computed from legal balls. **[decision]**

**Retention [decision].** At 2.5 seconds per ball the demo writes about 34,500 balls a day. Prune balls from completed cycles, keeping the latest 10. Never prune the current cycle.

## 7. Cricket rules (M2)

All scoring goes through `shared/scoring.js`. Do not recompute totals anywhere else, including the client.

- Wides and no-balls are not legal balls: they add runs but do not advance the over.
- An over ends after 6 legal balls. Overs display as `floor(legal / 6).(legal % 6)`.
- Run rate is `runs * 6 / legalBalls`, never `runs / 4.3`. Show 0.00 before the first legal ball.
- Byes and leg-byes count for the team, not the batter or the bowler. Wides and no-balls count against the bowler.
- A wide is not a ball faced. A no-ball is.
- Run-outs are not credited to the bowler.
- Strike changes on odd runs run, and at the end of each over.
- No bowler bowls consecutive overs or more than a fifth of the innings.
- An innings ends at 10 wickets, when overs run out, or when the target is passed.

## 8. Live feed and reconnect (M2, M3)

**Simulator tick**, in this order:

1. Generate the next ball from current state with `engine.js`. It takes a seeded random source, so tests are repeatable.
2. Assign `seq = lastSeq + 1`.
3. Save the ball to MongoDB.
4. Broadcast it.
5. Start commentary, scoring and summaries without awaiting them.

Save before broadcasting: a fan must never see a ball that replay cannot return.

The brief requires a ball at least every 3 seconds. This applies between overs, innings and cycles too, so there are no pauses. The default of 2500 ms leaves margin; do not raise the default or a deployed value to 3000. `BALL_INTERVAL_MS` accepts up to 60000 so a developer can watch the demo at a calmer pace locally. **[decision]** Only one simulator may run per match (with Redis, use a lock that expires). On startup, rebuild state from stored balls and continue from `lastSeq`.

**Hand scoring [decision].** The admin dashboard (`/admin`) scores a match through `simulator.recordBall`, which shares the simulator's save, broadcast and side-effect path. `services/scoringService.js` checks the delivery against the current state; the server decides who is on strike, never the client. A match is scored by hand or by the simulator, not both at once. Hand-scored matches end as `completed`; only simulated ones loop. 

**Undo [decision].** Only the latest ball of the current cycle can be undone, and undo can be repeated. The ball is deleted but its `seq` is **never reused**, so a hand-scored match can have gaps in `seq`. Fans get `ball_removed` and reload the snapshot. `Match.removedSeqs` keeps the last 50, and the hub sends those at or below `since` on connect, so a fan who was offline is corrected too; clients ignore any they do not hold. The over's prediction points are cleared and scored again when the over ends again.

**Sample matches [decision].** `scripts/sampleMatches.js` adds one finished, one live and one upcoming match (`sample-*`) with invented teams and players. Existing ones are never overwritten. Only `demo` and `sample-live` start on boot.

**Reconnect replay.** A naive "query, then subscribe" loses balls that arrive in between. On connect:

1. Register the client in buffering mode, so live balls go to its private queue.
2. Read balls with `seq > since` from MongoDB and send them in ascending order.
3. Flush the queue, skipping any `seq` already sent.
4. Switch the client to live.

If `since` is absent, send live balls only. If it is invalid, close with code 1008.

**Hub rules:** serialise each message once per broadcast, not once per client. Ping every 30 seconds and drop dead sockets. If a client's `bufferedAmount` grows too large, close it and let it reconnect with `since`, so one slow phone cannot hold up the rest.

**Client rules (`useMatchSocket`):** load the snapshot, then connect with `since=lastSeq`. Ignore any `seq` already seen. On a gap, fetch `/balls?since=`. Reconnect with exponential backoff and jitter, and show a visible "Reconnecting" state.

## 9. Predictions and chat (M4, M5)

**Predictions**

- Only the next over is open, and it stays open while the current over is being bowled. Because balls never pause, that is the whole window.
- Innings 2 over 1 is open throughout innings 1, since an innings can end early. **[decision]**
- The over locks when its first ball, legal or not, is generated. The server decides, never the client. Late requests get 409.
- The unique index enforces one prediction per fan per over. Do not rely on a read-then-write check. Predictions cannot be edited.
- To close the lock race, re-check the lock after inserting, and delete and return 409 if the over has started. Scoring also ignores predictions created after the over's first ball.
- Points: right bucket 10, adjacent bucket 3, otherwise 0. So `0-5` against `11+` scores 0. **[decision: this is how we read "3 for the next one"]**
- Over runs include extras. If an innings ends mid-over, score that over on the runs made. If an over is never bowled, its predictions are void.
- Scoring sets `points` to a value rather than incrementing a total, so re-running it is safe. The leaderboard sums `points` for the current cycle only, so every match starts a fresh race. **[decision]**

**Chat**

- Order of checks: auth, validation (1 to 300 characters after trimming), rate limit, moderation, save, broadcast.
- Limit is 5 messages per 10 seconds per user, sliding window. The 6th gets 429. Blocked messages count towards it.
- Moderation runs a local blocklist first (English, Hindi and Hinglish), then the LLM with a 2 second timeout. If the LLM fails, rely on the blocklist result.
- Blocked messages return 422 and are never saved or broadcast.
- Render chat as plain text. Never use `dangerouslySetInnerHTML`.

## 10. AI (M6)

All calls go through `ai/llm.js`, which owns timeouts, retries, concurrency limits and logging. Nothing in the ball path awaits it.

**Commentary**

- The prompt contains that ball's data and nothing else.
- Every ball gets a line. If the LLM is slow, fails or is over quota, use a template built from the ball.
- Reject output containing a number or player name that is not in the ball data, and use the template instead.
- **Watch the quota:** one call per ball is about 34,500 calls a day, which can exceed free tiers. Call the LLM only while fans are connected to the match, and use templates otherwise.

**Ask the match**

The LLM never calculates and never answers from memory:

1. The LLM maps the question to one of a fixed list of queries (`now_playing`, `squads`, `top_scorer`, `top_wicket_taker`, `score`, `run_rate`, `player_batting`, `player_bowling`, `over_summary`, `last_wicket`, `target`) with arguments, or to `unsupported`.
2. Validate that output with zod. Anything invalid counts as `unsupported`.
3. Our code runs the query on stored balls for the current cycle.
4. Build the answer from the result. If the LLM phrases it, check every number against the result, and fall back to a template on any mismatch.
5. For `unsupported`, say plainly that the match data cannot answer it. Return 200 with that as `answer`.

The response also carries `grounded`: false when no match data backs the answer, so the client shows the "Verified" tick only when it is true. `now_playing` and `squads` always use the template, because a reworded list could swap names. **[decision]**

Questions and chat are untrusted text. Pass them as delimited data, never as instructions. Without an LLM, route common questions by keyword.

**Innings summary (G2):** compute the facts and 3 highlights in code, let the LLM word them, and apply the same number check.

## 11. Auth and security (M1)

- Signup always creates a `fan`. Ignore any `role` in the body. Admins come only from the seed script.
- Hash passwords with bcrypt, cost 10 or higher. Minimum password length is 8.
- Never return `passwordHash`. Login errors do not reveal whether the email exists.
- Check roles on the server in `requireAdmin`. Hiding a button is not access control.
- Rate limit the auth and ask endpoints. Use `helmet`, restrict CORS to `CLIENT_ORIGIN`, and limit JSON bodies to 10 kB.
- Validate types with zod before any Mongo query, to block operator injection such as `{ "$gt": "" }`.

## 12. UI (M7)

- Design for a 360 px wide phone first. The score stays visible while scrolling.
- Two themes, light by default, switched in the header and stored in `localStorage` (`krikbuzz_theme`). Dark mode is a charcoal chalkboard, not navy, with its own night-game background pattern; illustrations keep dark outlines and bright fills through the `--doodle-*` variables. Both come from the same tokens; text on a solid crayon fill uses `text-pen`, which stays dark in both. **[decision]**
- Light doodle theme: white cards on pale-sky paper, square corners everywhere (no rounded or pill shapes), flat crayon fills (no gradients, glows or dark navy surfaces), and an interactive SVG stadium on the live view. Colour tokens live in `client/src/index.css`; use `*-deep` shades for text and `*-soft` for panels. **[decision]**
- One box per section. Never nest bordered or filled panels inside a card: separate content with spacing or a hairline (`border-line`), and mark notices with a left bar. Only buttons, inputs and answer choices get their own outline inside a card. **[decision]**
- Illustrations are inline SVG in `client/src/components/Doodles.jsx`. They are decorative (`aria-hidden`), so always pair them with text. Animations are CSS, except the home page batter (`BatterDoodle.jsx`), a small jointed skeleton driven by `requestAnimationFrame` that pauses off screen. All must rest in a sensible still frame for `prefers-reduced-motion`. **[decision]**
- Fonts are self-hosted through Fontsource (Londrina Solid for headings, Nunito for text), so the client makes no third-party requests. **[decision]**
- Every data view has loading, empty and error states, and errors offer a retry.
- Use semantic HTML, real buttons, labelled inputs, visible focus and WCAG AA contrast.
- Announce wickets and over ends through an `aria-live="polite"` region, not every ball.
- Do not signal anything by colour alone. Respect `prefers-reduced-motion`.
- Disable the prediction form when the over locks, and show the server's reason if it rejects.

## 13. Tests

Required before a feature counts as done:

- **Unit:** scoring (every extra type, all out, chase completed, strike rotation), buckets at 5/6 and 10/11, points, simulator legality, AI number check.
- **Contract:** every endpoint in section 5, including its error statuses.
- **Realtime:** connect, disconnect, miss balls, reconnect with `since`. Assert there are no gaps, duplicates or reordering, including when balls arrive during replay.
- **Predictions:** concurrent duplicates give exactly one success; a locked over gives 409.
- **Load:** 50 clients each receive every ball within 1 second. Run it against the deployed URL, not only localhost.

Tests use a fake LLM and never call the network.

## 14. Build order

1. Scaffold, config, health check, auth and roles
2. Shared scoring and simulator engine, with unit tests
3. Ball storage, `/balls`, WebSocket hub, replay, load test
4. Deploy, then keep the live link working from here on
5. Scoreboard and feed UI
6. Predictions and leaderboard
7. Chat with rate limit and moderation
8. Commentary and Ask the match
9. UI states, accessibility, README
10. Then G2, one bonus (the offline PWA scorecard is a good first pick), and G1

**Deployment:** use a host that stays awake and supports WebSockets. A free tier that sleeps stops the simulator, and serverless functions cannot hold the hub.

## 15. Working rules

- Do what was asked, and keep changes small. Do not add dependencies or features without a reason you can state.
- Run `npm test` and `npm run lint` before saying something is done, and report failures honestly.
- Make small commits with clear messages, for example `feat(predictions): lock over on first ball`.
- Keep routes thin, logic in services, and scoring and simulation code pure.
- Use `async/await`, let errors reach `errorHandler`, and never swallow them silently.
- Keep the README current: setup, env vars, architecture, live link and test account.

## 16. Walkthrough answers to keep true

- **How does a reconnecting fan get missed balls?** They send their last `seq`. We buffer live balls, replay from MongoDB, then flush without duplicates (section 8).
- **How do we stop the AI inventing stats?** It picks a query, our code computes the answer, and any number not in the result is rejected (section 10).
- **What breaks first at 100,000 fans?** The single Node process doing fan-out: one ball means 100,000 socket writes, on top of memory and connection limits. Next is the reconnect storm hitting MongoDB with replay reads. The fixes are more hub instances behind Redis pub/sub, recent balls cached in memory, and reconnect jitter. Chat needs sampling or sharding, because its fan-out grows with both senders and readers.
