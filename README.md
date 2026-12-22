# Kaboom Kitties — online multiplayer card game

An original, real-time, server-authoritative party card game in the "draw a card and try
not to explode" genre. All branding and artwork are original and not affiliated with any
existing product.

> Build status: **Phases 1–4 built and verified live.** The deterministic game engine is fully
> unit-tested; the landing page and card art are built; the multiplayer backend (Supabase schema +
> RLS, authoritative API routes, realtime ping) and the in-game UI (lobby + game table) run against
> a real hosted Supabase project — a full flow was exercised end to end: anonymous sign-in → create
> room → realtime lobby update on join → start game (real deck deal) → sanitized per-player state →
> play action (Nope window opened correctly). Matchmaking, bots-in-multiplayer, chat and reconnection
> (Phase 5) are next.

## Tech stack

- **Next.js 16** (App Router) + **React 19** + **TypeScript**
- **Tailwind CSS v4**
- **Framer Motion** (animations), **Lucide** (icons), **Zustand** (planned client state)
- **Supabase** (Postgres + Auth + Realtime) — planned, local-first via the Supabase CLI
- **Vitest** for unit/integration tests
- **Vercel** target for deployment

## Running it

```bash
npm install
# dev tooling (vite/vitest peer ranges) installs cleanly with:
npm install -D vite vitest @vitest/coverage-v8 --legacy-peer-deps

npm run dev        # http://localhost:3000
npm run build      # production build
npm test           # run the engine test suite (29 tests)
npm run test:coverage
npm run typecheck
```

### Local multiplayer backend (Supabase)

Requires Docker running.

```bash
npm run db:start   # boots local Postgres + Auth + Realtime (prints URLs + keys)
# copy .env.local.example -> .env.local and paste the printed anon + service_role keys
npm run db:reset   # applies migrations in supabase/migrations/
npm run dev        # the API routes now talk to local Supabase
npm run db:stop
```

Anonymous auth is enabled so every visitor gets a stable user id (no login UI yet).

## Architecture

The game logic lives in `src/lib/game-engine/` and is **pure, deterministic, and transport-agnostic**:
it never touches the database, the network, or React. The server owns a single authoritative
`GameState`, applies actions through `applyAction`, persists the result, and broadcasts a
**sanitized** per-player view. Clients never receive hidden information.

### Multiplayer backend (Phase 3)

| Layer | Where | Notes |
| --- | --- | --- |
| Schema + RLS | `supabase/migrations/` | `games.state` (full private state) has RLS on with **no client policies** — only the service role reads/writes it |
| Service writer | `src/lib/server/game-store.ts` | load → `applyAction` → drive bots → persist (optimistic concurrency on `state_version`) → events + snapshot → stats → realtime ping |
| Rooms | `src/lib/server/room-store.ts` | authoritative code/seat/capacity |
| API routes | `src/app/api/` | `POST /api/rooms`, `/rooms/join`, `/rooms/[id]/{ready,leave,start}`, `/games/[id]/action`, `GET /games/[id]/state` — all Zod-validated and auth-gated |
| Realtime | `src/lib/server/broadcast.ts` + `src/lib/client/useGameState.ts` | server broadcasts only a non-secret `state_changed` ping; clients refetch their sanitized state from the authenticated route |
| Clients | `src/lib/supabase/` | browser (anon, RLS) vs service-role (server only) |

The draw-pile order, hands, and See-the-Future peeks never leave the server except through
`sanitizeFor`, and never travel over a realtime channel.

| File | Responsibility |
| --- | --- |
| `types.ts` | All engine types, the `GameState` shape, and the `GameAction` union |
| `rng.ts` | Serializable, seedable PRNG (deterministic shuffles) + `secureSeed()` |
| `cards.ts` | Card metadata and the base-deck composition |
| `deck.ts` | Build / draw / insert / peek helpers (deck[0] = top) |
| `game-state.ts` | `createGame` (lobby) and `dealAndStart` (deal + insert kittens) |
| `turn-manager.ts` | Turn progression and Attack handling |
| `card-effects.ts` | Concrete effect of each resolved action |
| `game-actions.ts` | **Authoritative dispatcher**: validates every action, runs the Nope flow |
| `elimination.ts` / `winner.ts` | Player elimination and win detection |
| `flow.ts` | `whoMustAct`, `eligibleNopers`, `availableCombos` (for timers, bots, UI) |
| `sanitize.ts` | `sanitizeFor(state, viewerId)` — the only thing a client should ever see |
| `bots.ts` | Server-side AI (Easy/Normal/Hard). Bots never read the deck order |
| `index.ts` | Public barrel |

### Security model

`sanitizeFor` is the single source of a client-facing view. It exposes only: public player info
(with hand **counts**, not hands), the deck **count** (never its order), the discard pile, turn
state, pending-resolution metadata, the viewer's own hand, and the viewer's own See the Future
reveal. A test asserts the serialized opponent view contains no leaked deck/hand data.

## Ruleset (base game) and documented decisions

Where the official rules are ambiguous, we picked one behavior and keep it consistent (configurable
via `settings.houseRules`):

- **Deck (60 cards):** 4 Attack, 4 Skip, 4 Favor, 4 Shuffle, 5 See the Future, 5 Nope,
  24 Cat (6 designs × 4 — Cool, Hungry, Sleepy, Alien, Pirate, Wizard), 6 Defuse, and 4 Exploding
  Creatures (of which `players − 1` are shuffled into the draw pile).
- **Starting hand:** 7 cards + 1 Defuse each. After dealing, extra Defuses return to the draw pile
  per player count: 2p→2, 3p→2, 4p→2, 5p→1; any remaining Defuses are excluded.
- **Turn:** play any number of cards, then draw to end your turn (unless Skip/Attack ended it).
- **Attack (stacking by default):** a fresh Attack gives the next player **2** turns; an Attack
  played while already under attack passes the whole stack **+ 2** (2 → 4 → …). Set
  `attackStacks: false` for the non-stacking variant (always exactly 2).
- **Defuse:** you may decline a Defuse and explode. On use, you secretly reinsert the kitten at any
  position (only you learn the position).
- **Nope:** reactive; may Nope a Nope (`allowNopeChains: true` by default). A Noped Skip/Attack does
  **not** end the originator's turn. Exploding Kitten and Defuse cannot be Noped.
- **Combos:** 2 matching cats → steal a random card; 3 matching → name and take a card; 5 different
  cats → take a named card from the discard pile. Combos are Nope-able.

## Roadmap

- **Phase 3 — Persistence & multiplayer (built):** Supabase schema + RLS, authoritative API routes
  with optimistic-concurrency writes, realtime `state_changed` broadcast. Pending: live run against
  the local stack, reconnection/disconnect handling, and chat wiring.
- **Phase 4 — Game UI (built):** landing create/join (`PlayPanel`), lobby (`/room/[id]`), and the
  game table (`/game/[id]` → `GameTable`) with hand, draw, combos, and reactive overlays (defuse,
  placement, favor, nope, see-the-future, winner), wired via `useGameState` + the `api` client with
  Framer Motion. Pending: live play-through, reconnection UX, chat panel.
- **Phase 5 — Social & matchmaking:** Quick Match, bots in multiplayer, chat, stats, reconnection.
- **Phase 6–7 — QA & deploy:** integration/E2E tests, concurrency testing, Vercel + Supabase.
