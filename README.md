# Arkiv Research Agent

An AI research agent whose **memory lives entirely as Arkiv entities** — owned by your wallet and readable by any app that speaks to Arkiv. Built for the Arkiv × ETHNS Builder Challenge (AI track: *"memory you actually own, portable across any app that reads Arkiv"*).

Ask a question → the agent searches the web, answers with citations, and persists every artifact (messages, the research task, sources, durable memories) on-chain. Connect a wallet and it's privately yours; disconnect and reconnect anywhere and your memory comes back.

## How it works

```mermaid
flowchart LR
    U["Browser<br/>(identity wallet)"]
    API["Next.js API<br/>(server signs)"]
    A["Agent wallet<br/>(unique $creator)"]
    E[("Arkiv entities")]

    U -->|"connect → session cookie"| API
    U -->|"fund once (gas)"| A
    API -->|"derives per user"| A
    A -->|"signs all writes"| E
```

> Users fund their **own** agent wallet from their connected wallet, so the connecting wallet needs a little testnet gas (GLM) on the Arkiv chain.
- **Identity wallet** (MetaMask): who you are. Connect once, no per-message signing.
- **Agent wallet**: a key deterministically derived server-side from `WRITER_MASTER_SEED + your address`. You fund it once with gas; thereafter the server signs every write with it. This gives each user a **unique on-chain `$creator`** (tamper-proof, per-user isolation) while keeping the UX gasless and popup-free.
- **Memory = entities**: all agent state is written as typed Arkiv entities, scoped to your `$creator` and namespaced with a `PROJECT_ATTRIBUTE`.

### Entity model

| Entity | Holds | Key relations | TTL |
|---|---|---|---|
| `profile` | the user's research profile | — | 365d |
| `conversation` | a chat thread (titled from first message) | `profileKey` | 90d |
| `message` | one user/assistant message | `conversationKey` | 90d |
| `task` | research objective for a thread | `conversationKey`, `profileKey` | 365d |
| `longTermMemory` | durable distilled findings (recalled into prompts) | `conversationKey`, `taskKey` | 365d |
| `workingMemory` | short-horizon planning notes | `taskKey`, `conversationKey` | 90d |
| `researchSource` | cited web source | `messageKey`, `taskKey` | 90d |
| `reflection` | agent self-critique / insights | `taskKey` | 90d |
| `toolCall` | tool invocation log | `messageKey`, `taskKey` | 90d |

## Arkiv integration highlights

- **Typed schema** — 9 separate entities, `PROJECT_ATTRIBUTE` namespacing, no array anti-patterns.
- **Queries** — multi-filter (`entityType` + foreign keys + `$creator`), cursor pagination, client-side ordering.
- **Ownership** — per-user agent key → unique `$creator`; server-enforced session so a client can never read another address's data.
- **Relationships** — foreign keys across all entities (`conversationKey`, `taskKey`, `profileKey`, …).
- **Differentiated expiration** — domain-appropriate `expiresIn` per entity type.
- **Resilience** — `withArkivRetry` rides through the testnet's transient `context cancelled` aborts.



## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 · Zustand · `@arkiv-network/sdk` + viem · LangChain (`ChatOpenAI`) · Tavily web search.

## Setup

```bash
npm install
cp .env.example .env.local  
npm run dev                 
```








## Project structure

```
src/
  app/                     # App Router pages + API routes
    api/{session,agent-wallet,chat,conversations,tasks,memories,sources,health}/
  components/research/     # workspace UI (chat, sidebar, inspector, wallet, dino loader)
  lib/
    agent/                 # config, agent run loop (run.ts), model
    arkiv/                 # client, queries, writes, user-wallet (key derivation), entities, types
    auth/                  # session cookie, request-scoped user context, route gate
  store/                   # zustand store
```

