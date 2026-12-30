# AKIRA — Your Personal AI

Akira is a private AI companion: the digital AI identity of **Kartik (Akira)**, built so his girlfriend can chat with
an AI that talks, teases and cares in a way inspired by him — in natural Hinglish, with real long-term memory.

> Akira is always transparent that it is an **AI inspired by Kartik**, never the human himself.

## Features

- **Real Gemini integration** (official `@google/genai` SDK), server-side only. Streaming replies with a typing animation.
- **Personality & identity** — Akira/Kartik identity rules, Hinglish/English/Hindi mirroring, honesty rules (no invented memories, no false claims of being human, never discourages talking to the real Kartik). See `src/lib/persona/systemPrompt.ts`.
- **Two memory layers**
  - *Short-term*: a bounded window of recent messages + a rolling, auto-generated summary of older messages in each chat (`src/lib/memory/summarize.ts`) — the whole chat is never re-sent.
  - *Long-term*: after each reply Gemini extracts durable facts (details, nicknames, dates, inside jokes, emotional events…), saved in PostgreSQL. Before each reply only the **relevant** memories (+ related past-chat summaries/snippets) are retrieved and injected (`src/lib/memory/`).
- **Memory page** — view, search, filter, add, edit, delete memories (or wipe all).
- **Chat UI** — dark purple/blue theme, markdown + code blocks, timestamps, copy, regenerate, auto-scroll, typing indicator, error toasts, mobile-first layout.
- **Conversations** — history sidebar, new chat, rename, delete, clear chat (with confirmation).
- **Private access** — passcode login, signed httpOnly session cookie (30 days), every API route is protected, brute-force lockout.
- **Settings** — her name/nicknames, "About Kartik" personality notes, language mode, timezone, memory on/off, Gemini status.

## Project structure

```
src/
  app/                    Next.js routes
    api/                  Backend API routes (auth, chat, conversations, memories, settings, health)
    login/ memory/ settings/ page.tsx
  components/             Frontend (chat/, memory/, settings/, auth/, ui/)
  config/                 env.ts (server config), profile.ts (shared types)
  db/                     Drizzle schema, connection, schema bootstrap, repositories/
  lib/
    gemini/               Gemini client + error mapping (server-only)
    persona/              Akira's personality / system prompt
    memory/               Retrieval, extraction, summarisation
    chat/                 Prompt/context assembly
    auth/                 Sessions + passcode
    client/               Browser-side fetch/stream helper
  proxy.ts                Auth gate for pages and APIs
```

## Run locally

Requirements: Node 20+, PostgreSQL.

```bash
npm install
cp .env.example .env        # then fill it in
npm run dev                 # http://localhost:3000
```

`.env`:

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Your key from <https://aistudio.google.com/apikey> (server only) |
| `GEMINI_MODEL` | Gemini model name, e.g. `gemini-2.5-flash` (defaults to that if unset) |
| `DATABASE_URL` | PostgreSQL connection string |
| `ACCESS_PASSCODE` | The passcode for the login screen |
| `SESSION_SECRET` | Long random string signing the login cookie (`openssl rand -hex 32`) |

Tables are created automatically on first use (idempotent). You can also run `npx drizzle-kit push` if you prefer.
`.env` is git-ignored — only `.env.example` is committed.

## Deploy (Vercel + Supabase)

1. **Supabase**: create a project → *Project Settings → Database → Connection string* → copy the **pooler** URI (Transaction mode, port 6543). SSL is enabled automatically for non-local hosts.
2. **GitHub**: push this repo (no secrets are in it).
3. **Vercel**: import the repo and add environment variables: `GEMINI_API_KEY`, `GEMINI_MODEL`, `DATABASE_URL`, `ACCESS_PASSCODE`, `SESSION_SECRET`.
4. Deploy. Open the URL, enter the passcode — done. Both of you can use the same link from anywhere; history and memories live in Postgres, so they survive restarts and redeploys.

Notes:
- Chat replies stream; `maxDuration` is 60s. Memory extraction/summarisation runs after the reply is sent (`after()`).
- The login lockout is in-memory per server instance (fine for a private app; add an external store if you need stricter limits).
- Anyone with the passcode can read all chats. Pick a strong one and share it only with her.

## Make Akira sound more like Kartik

1. Open **Settings → About Kartik** and write real details: how he jokes, favourite phrases, interests, how he comforts. Akira treats this as truth and won't invent beyond it.
2. Add her name and nicknames.
3. Add important dates/inside jokes in **Memory** (or just tell Akira in chat — it saves them automatically).
4. For deeper changes edit `src/lib/persona/systemPrompt.ts`.

## Troubleshooting

- **"Gemini isn't configured"** — `GEMINI_API_KEY` is missing/placeholder; set it and restart.
- **"Gemini rejected the API key" / "model wasn't found"** — check `GEMINI_API_KEY` / `GEMINI_MODEL`.
- **Rate limit message** — free-tier quota; wait a minute or use a different model.
- **Can't log in** — `ACCESS_PASSCODE` must be set on the server.
