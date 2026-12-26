<div align="center">

<img src="./public/android-chrome-192x192.png" width="96" alt="phChat logo" />

# phChat

**Your personal multi-model AI assistant.**

A private, multi-user chat interface for [TokenHarbor](https://tokenharbor.ai) models, built on a fork of [NextChat](https://github.com/ChatGPTNextWeb/NextChat).

[Live app](https://phchat-pink.vercel.app) · [Repository](https://github.com/parvezhossainme/phChat) · [Upstream NextChat](https://github.com/ChatGPTNextWeb/NextChat)

</div>

---

## Overview

phChat is a personal deployment of NextChat configured for a small group of invited users:

- **One API provider** — every model goes through TokenHarbor's OpenAI-compatible endpoint. No OpenAI, Anthropic, Google or DeepSeek subscriptions are required.
- **Free models by default** — new conversations start on the best verified free model (`deepseek-v4.1-flash:free`).
- **Agent Pass models** — all 24 models covered by the TokenHarbor Agent Pass are available and clearly labelled.
- **Server-enforced allowlist** — only verified Free / Agent Pass models can be called. Office/Frontier-only and wallet-billed models are hidden and rejected server-side; phChat never falls back to a billable model.
- **User accounts with invite-code signup** — email + password login stored in Neon Postgres via Prisma. Registration requires a secret invite code. Sessions are HttpOnly cookies backed by hashed tokens in the database.
- **Per-user chat history** — conversations are saved to Postgres per user and synced across devices; IndexedDB remains an offline cache.
- **Private by default** — the TokenHarbor key lives only on the server, passwords are bcrypt-hashed, and users can only access their own conversations.
- **Zero additional monthly cost** — Vercel Hobby (free) + Neon free tier + TokenHarbor Free allowance and Agent Pass. No paid databases, storage, monitoring or dependencies.

## Features

- Email/password login, invite-code registration, logout, account section in settings
- Per-user conversation history synced to Postgres (pull/merge/push, deletions propagated)
- Streaming AI responses (SSE), stop generation, regenerate, edit messages
- Multiple conversations
- Model switching between Free and Agent Pass models with readable names
- Markdown, GFM, LaTeX (KaTeX), Mermaid diagrams, syntax-highlighted code blocks, code copy
- Custom system prompts, prompt templates, built-in masks
- Chat export (Markdown / PNG / JSON) and import
- Artifacts and code previews (local)
- Reasoning output display (when the model returns reasoning)
- Image attachments for vision-capable models
- PWA installation (manifest + icons + service worker)
- Light / dark / auto themes, responsive desktop and mobile layouts
- English and Bengali UI translations (plus upstream locales)

## Design system

phChat uses a dark-first, technical visual language inspired by the [D-Modem brand](https://github.com/D-Modem/brand) (palette, typography and motifs only — all phChat CSS, SVG and icons are original, and no AGPL-3.0 assets or code are copied):

- **Palette:** background `#0a0f1c`, panels `#121a2e` / `#0d1527`, text `#e8f0ff`, muted `#7f8bab`, carrier-green accent `#3dff9a`. Rainbow Books stripes: red `#ff4d5e`, orange `#ff8a3d`, yellow `#ffd23d`, green `#3ddc84`, blue `#3d8bff`, purple `#a66bff`.
- **Typography:** system UI font for body text; Sauce Code Pro / Source Code Pro / system monospace for labels, model names, inputs, metadata and code (no external font requests).
- **Motifs:** QAM-constellation dot-grid background, 3–4px rainbow stripe on the app/auth frame, green left-border accents on selected cards and chat items, dark terminal code blocks with rainbow syntax highlighting.
- **Themes:** dark is the default for new users; light theme is fully supported and switchable in Settings (`Theme`). Tokens live in `app/styles/globals.scss`, with markdown/highlight overrides in `app/styles/phchat-theme.scss`.

## TokenHarbor integration

Verified against the live TokenHarbor documentation and API on **2026-12-26**:

| Item | Verified value |
| --- | --- |
| Base URL | `https://tokenharbor.ai` (NextChat appends `/v1/chat/completions`) |
| OpenAI-compatible endpoint | `POST https://tokenharbor.ai/v1/chat/completions` |
| Auth | `Authorization: Bearer thk_live_...` (Universal Key) |
| Streaming | Supported (`stream: true`, SSE `data:` chunks, terminated by `data: [DONE]`) |
| Reasoning | Supported per model; efforts advertised via `/v1/models` `reasoning` field; reasoning deltas are displayed by the UI |
| Vision | Supported per model (see `VISION_MODELS` / `vision` flag in the catalog) |
| Tool calling | Supported per model (`tool_call: true`, `tools`, `tool_choice`) |
| Free allowance | Rolling 7-day window, `:free` model ids, never billed, rate-limited with HTTP 429 when exhausted |
| Agent Pass | Included with the account; covers 24 models in the current catalog |
| Same API key? | **Yes** — one Universal Key works for Free models and Agent Pass models (and the rest of the catalog) |
| Rate limits | Free accounts: 60 req/min and 1,800 req/hour per account; paid/Pass accounts: no request-rate cap; free models still use the rolling 7-day allowance |

### Models

The single source of truth is [`app/config/phchat.ts`](./app/config/phchat.ts). It mirrors `GET https://tokenharbor.ai/v1/models` (fields `id`, `label`, `covered_by_plans`) and the public catalog (`inputModalities`).

#### Free models (4)

| Model ID | Display name | Vision | Reasoning | Context |
| --- | --- | --- | --- | --- |
| `deepseek-v4.1-flash:free` | DeepSeek V4.1 Flash (Free) — **default** | Yes | Yes | 1,048,576 |
| `mimo-v2.5:free` | MiMo V2.5 (Free) | Yes | No | 1,048,576 |
| `mimo-v2.6-flash:free` | MiMo V2.6 Flash (Free) | Yes | No | 1,048,576 |
| `deepseek-v4-flash:free` | DeepSeek V4 Flash (Free) | No | — | 1,000,000 |

#### Agent Pass models (24)

| Model ID | Display name | Vision | Reasoning | Context |
| --- | --- | --- | --- | --- |
| `claude-haiku-5.5` | Claude Haiku 5.5 (Agent Pass) | Yes | Yes | 1,000,000 |
| `gpt-6-luna` | GPT-6 Luna (Agent Pass) | Yes | Yes | 1,050,000 |
| `gpt-6-luna-fast` | GPT-6 Luna Fast (Agent Pass) | Yes | Yes | 1,050,000 |
| `gpt-5.6-luna` | GPT-5.6 Luna (Agent Pass) | Yes | — | 1,050,000 |
| `gpt-5.6-luna-fast` | GPT-5.6 Luna Fast (Agent Pass) | Yes | — | 1,050,000 |
| `glm-5.3-flash` | GLM 5.3 Flash (Agent Pass) | Yes | Yes | 1,000,000 |
| `deepseek-v4.1-flash` | DeepSeek V4.1 Flash (Agent Pass) | Yes | Yes | 1,048,576 |
| `deepseek-v4.1-flash-1017` | DeepSeek V4.1 Flash 1017 (Agent Pass) | Yes | Yes | 1,048,576 |
| `deepseek-v4.1-flash-1017-fast` | DeepSeek V4.1 Flash 1017 Fast (Agent Pass) | Yes | Yes | 1,048,576 |
| `deepseek-v4.1-flash-1214` | DeepSeek V4.1 Flash 1214 (Agent Pass) | Yes | Yes | 1,048,576 |
| `deepseek-v4.1-flash-1214-fast` | DeepSeek V4.1 Flash 1214 Fast (Agent Pass) | Yes | Yes | 1,048,576 |
| `deepseek-v4-flash` | DeepSeek V4 Flash (Agent Pass) | No | — | 1,000,000 |
| `deepseek-v3.2` | DeepSeek V3.2 (Agent Pass) | No | — | 128,000 |
| `mimo-v2.5` | MiMo V2.5 (Agent Pass) | Yes | No | 1,048,576 |
| `mimo-v2.5-pro` | MiMo V2.5 Pro (Agent Pass) | No | No | 1,048,576 |
| `mimo-v2.6-flash` | MiMo V2.6 Flash (Agent Pass) | Yes | No | 1,048,576 |
| `qwen3.6-flash` | Qwen3.6 Flash (Agent Pass) | Yes | — | 1,000,000 |
| `qwen3.7-flash` | Qwen3.7 Flash (Agent Pass) | Yes | — | 1,000,000 |
| `qwen3.8-flash` | Qwen3.8 Flash (Agent Pass) | Yes | — | 1,000,000 |
| `qwen4-35b-a3b` | Qwen4 35B A3B (Agent Pass) | Yes | — | 1,048,576 |
| `minimax-m3.1-flash` | Minimax M3.1 Flash (Agent Pass) | Yes | — | 1,000,000 |
| `muse-ember` | Muse Ember (Agent Pass) | Yes | Yes | 1,048,576 |
| `muse-ember-1.1` | Muse Ember 1.1 (Agent Pass) | Yes | — | 1,048,576 |
| `subq-savant-1.5` | Subq Savant 1.5 (Agent Pass) | Yes | — | 4,194,304 |

**Hidden / blocked:** every other TokenHarbor model (77 models covered only by Office Pass / Frontier Pass, or wallet-billed with no pass coverage). Requests for them return `403` from phChat without contacting TokenHarbor.

#### Changing the model list

1. Edit `PCHAT_FREE_MODELS` / `PCHAT_AGENT_PASS_MODELS` in `app/config/phchat.ts` (id, label, tier, vision, reasoning, context).
2. Optionally regenerate `CUSTOM_MODELS`, `VISION_MODELS`, `DEFAULT_MODEL` in Vercel env (the server falls back to the built-in catalog if these env vars are omitted).
3. Commit, push, and redeploy.

## Authentication & database

Accounts, sessions and chat history live in **Neon Postgres**, accessed through **Prisma** (`prisma/schema.prisma`).

| Table | Purpose |
| --- | --- |
| `User` | `id`, unique lowercase `email`, optional `name`, `passwordHash` (bcrypt, cost 12), `role` (`USER` / `ADMIN`), timestamps. The first account created on a fresh database becomes `ADMIN`. |
| `AuthSession` | `tokenHash` (SHA-256 of the random session token; the raw token is only in the HttpOnly cookie), `userId`, `expiresAt`, `lastSeenAt`. Max 10 active sessions per user. |
| `ChatSession` | `userId`, `clientId` (NextChat session id), `topic`, `payload` (JSONB with the full conversation, messages, mask, stats), timestamps. Unique per `(userId, clientId)`. |

### Auth flow

- `POST /api/auth/register` — `{email, password, name?, inviteCode}`. Requires `INVITE_CODE`; validates password length (10+), creates user + session, sets `phchat_session` cookie (HttpOnly, Secure on HTTPS, SameSite=Lax, 30 days).
- `POST /api/auth/login` — `{email, password}`. Generic 401 on failure, rate-limited per IP and per account.
- `POST /api/auth/logout` — deletes the DB session and clears the cookie.
- `GET /api/auth/me` — returns the logged-in user or 401.
- All chat API routes authenticate with the session cookie via `app/api/auth.ts`. Client-supplied API keys are ignored/rejected; the TokenHarbor key is injected server-side.

### Chat history sync

- On login the client pulls `GET /api/chat/sessions`, merges with local IndexedDB history (newest `lastUpdate` wins, empty placeholders ignored), pushes local-only conversations via `POST /api/chat/sessions/sync`, and starts a debounced sync subscription (`app/lib/chat-sync.ts`).
- Changes are saved with `PUT /api/chat/sessions/[clientId]`; deletions with `DELETE`. Every query is scoped to the logged-in `userId`.
- Payloads are validated/whitelisted and capped at 2 MB per session; max 300 sessions per user.
- Logout stops sync and clears local conversations so the next user on the same browser cannot read them.
- Images uploaded through the service-worker cache are browser-local URLs and may not render on another device; text, code and other message content sync.

## Environment variables

Copy `.env.template` to `.env.local` for local development. Set the same variables in **Vercel → Project → Settings → Environment Variables** (Production and Preview).

| Variable | Example / placeholder | Purpose |
| --- | --- | --- |
| `OPENAI_API_KEY` | `thk_live_...` | TokenHarbor Universal Key. **Server-only secret.** |
| `BASE_URL` | `https://tokenharbor.ai` | TokenHarbor base URL (no `/v1` suffix). |
| `DATABASE_URL` | Neon pooled URL | Postgres connection used at runtime (use the `-pooler` host). **Secret.** |
| `DIRECT_URL` | Neon direct URL | Direct connection used by `prisma migrate deploy`. **Secret.** |
| `INVITE_CODE` | strong random string(s) | Required for signup; comma-separated for multiple codes. Empty disables registration. **Secret.** |
| `SESSION_TTL_DAYS` | `30` | Optional session lifetime (default 30, max 365). |
| `HIDE_USER_API_KEY` | `1` | Reject client-supplied API keys. |
| `ENABLE_BALANCE_QUERY` | `0` | Disable balance/usage queries. |
| `DISABLE_FAST_LINK` | `1` | Ignore settings embedded in URLs. |
| `CUSTOM_MODELS` | `-all,+<id>@OpenAI=<name>,...` | Server-provided model list for the UI. |
| `DEFAULT_MODEL` | `deepseek-v4.1-flash:free` | Default model for new conversations. |
| `VISION_MODELS` | comma-separated ids | Authoritative list of image-capable models. |
| `ENABLE_MCP` | *(empty)* | MCP stays disabled. |
| `WHITE_WEBDAV_ENDPOINTS` | *(empty)* | WebDAV sync stays disabled unless explicitly configured. |

> The legacy shared `CODE` access password is no longer used. You can remove `CODE` from Vercel after deploying this branch.

## Security model

- **User authentication** — the UI redirects to `/#/auth` until a session exists; login and registration are server-side, rate-limited, and protected by same-origin checks. Passwords are bcrypt-hashed (cost 12) and never returned or logged. Session tokens are random 256-bit values stored only as SHA-256 hashes in Postgres, delivered in an HttpOnly cookie.
- **Invite-only signup** — registration requires `INVITE_CODE` (timing-safe comparison). Without it, registration returns 403.
- **CSRF protection** — cookie-authenticated mutating routes check `Origin`/`Sec-Fetch-Site` via `checkSameOrigin`.
- **Authorization** — chat history routes always filter by the authenticated user id; users cannot read, overwrite or delete another user's conversations.
- **Server-side secrets** — `OPENAI_API_KEY` and `DATABASE_URL` are server-only, never returned by `/api/config`, included in client bundles, or logged.
- **API hardening**
  - Only `POST /api/openai/v1/chat/completions` and `GET /api/openai/v1/models` are allowed.
  - Model allowlist enforced in `app/api/common.ts` and `app/api/openai.ts` using `app/config/phchat.ts`; unknown models return `403` with no upstream call.
  - Upstream URL comes only from server env `BASE_URL` (must be HTTPS); client `x-base-url` and other overrides are ignored.
  - Generic proxy (`app/api/proxy.ts`), all non-OpenAI providers, Tencent, artifacts, Upstash and WebDAV endpoints require auth and/or are disabled.
  - Wildcard CORS headers and external Next.js rewrites (`/api/proxy/*`, `/sharegpt`, `/google-fonts`) removed.
  - Best-effort rate limiting per IP and per user (chat: 60/min; login/register throttled; history writes: 120/min).
  - `fail-closed`: missing session, `OPENAI_API_KEY`, or database errors reject API requests.
- **Privacy**
  - No Google Analytics, Tag Manager, Vercel Analytics/Speed Insights, GitHub update checks, Google Fonts requests, plugin CDN fetches, emoji CDN or sharegpt uploads.
  - Conversations are stored in your Neon Postgres database per user; nothing is shared with third parties other than the TokenHarbor model API.
  - `robots.txt` disallows crawling; page metadata sets `noindex`.
  - Security headers: `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`.

## Local development

Requirements: Node.js 18.17+ (Node 22+ recommended), Yarn 1.x, a Postgres database (Neon free tier works).

```bash
npx yarn@1.22.19 install --frozen-lockfile
cp .env.template .env.local   # fill in OPENAI_API_KEY, DATABASE_URL, DIRECT_URL, INVITE_CODE

# Create tables once (this wrapper safely loads .env.local):
node scripts/prisma.mjs migrate deploy

./run.sh                      # generates Prisma client, builds and starts on :3000
```

Other modes:

```bash
./run.sh dev                  # Next.js dev server
./run.sh build                # build only
PORT=4000 ./run.sh            # custom port
```

Open `http://localhost:3000`, sign up with the `INVITE_CODE` (the first account becomes `ADMIN`), and start chatting.

Useful commands:

```bash
node scripts/prisma.mjs migrate status   # check migrations
node scripts/prisma.mjs studio           # inspect the database
node scripts/create-user.mjs --email user@example.com --admin   # create/update a user
```

> Use `prisma migrate deploy` (not `migrate dev`) against Neon — the initial migration is already in `prisma/migrations/` and `migrate dev` requires a shadow database. Do not `source .env.local` in the shell: values contain unquoted `(`, `&` and spaces. Use `scripts/prisma.mjs` (or `npx yarn@1.22.19 db:migrate`) instead.

## Deployment (Vercel Hobby)

1. Vercel project **phchat** is connected to `https://github.com/parvezhossainme/phChat`; production branch `main`. The `auth-phme` branch creates preview deployments without affecting production.
2. Framework preset: **Next.js**. Install command `yarn install`, build command `yarn build` (runs `prisma generate` automatically).
3. Add the environment variables above to **Production** and **Preview** (including `DATABASE_URL`, `DIRECT_URL`, `INVITE_CODE`).
4. Apply migrations to the Neon database once:
   `node scripts/prisma.mjs migrate deploy` (locally with `.env.local`) or `npx prisma migrate deploy` in CI where `DATABASE_URL`/`DIRECT_URL` are already exported.
5. Push to `main` (or merge the approved branch) → automatic production deployment. HTTPS is enabled by Vercel.
6. Production URL: `https://phchat-pink.vercel.app` (`phchat.vercel.app` is already taken by another Vercel account, so Vercel assigned the `phchat-pink` subdomain).

No paid add-ons, storage or monitoring are used. Neon free tier is sufficient for personal use.

## Maintenance

### Rotate the TokenHarbor API key

1. In TokenHarbor Dashboard → API keys, create a **new** key (optionally set a per-key monthly spend cap).
2. Update `OPENAI_API_KEY` in Vercel → Settings → Environment Variables (Production + Preview).
3. Trigger a redeploy (Deployments → ⋯ → Redeploy, or push a commit).
4. Verify chat works, then **revoke the old key** in TokenHarbor.
5. Update your local `.env.local` if you develop locally.

### Invite codes and user accounts

- **Rotate the invite code:** update `INVITE_CODE` in Vercel env and redeploy. Existing users are unaffected; old codes stop working for new signups immediately. Use comma-separated values to allow multiple codes: `INVITE_CODE=code1,code2`. Set it empty to close registration.
- **Create a user without signup:** `node scripts/create-user.mjs --email user@example.com --password 'strong-password' --name "Name" [--admin]` (loads `.env.local`; run locally against Neon).
- **Reset a password / revoke sessions:** `node scripts/create-user.mjs --email user@example.com --reset-password` (prints a new random password once and deletes that user's sessions).
- **Promote to admin:** add `--admin`.
- **Force logout everywhere:** delete rows from `AuthSession` for that user in Prisma Studio or via the reset script.

### Deploy and roll back

- **Deploy:** push to `main` (or run `vercel --prod` from a logged-in CLI).
- **Roll back:** Vercel → Project → Deployments → select a previous healthy deployment → **Promote to Production**. Or revert the commit on `main` and push.
- **Database migrations:** migrations are additive in `prisma/migrations/`; run `prisma migrate deploy` before deploying code that needs new columns/tables. Back up data from Neon before destructive changes (Neon dashboard → Branches / point-in-time restore).

### Sync with upstream NextChat

Automatic upstream updates are intentionally **not** enabled, because they could overwrite phChat's security hardening, auth and branding.

To pull upstream changes manually:

```bash
git remote add upstream https://github.com/ChatGPTNextWeb/NextChat.git   # once
git fetch upstream
git log --oneline main..upstream/main        # review
git checkout -b sync-upstream
git merge upstream/main                       # resolve conflicts carefully
# re-verify: app/api/auth.ts, app/api/common.ts, app/api/openai.ts,
# app/api/[provider]/[...path]/route.ts, app/config/phchat.ts,
# app/config/server.ts, app/lib/auth.ts, app/lib/chat-sync.ts,
# app/store/access.ts, app/components/auth.tsx, app/components/home.tsx,
# app/components/settings.tsx, app/layout.tsx, public/plugins.json,
# prisma/schema.prisma, next.config.mjs
npx yarn@1.22.19 build
```

Then open a PR, test, and merge. Keep `LICENSE` and upstream attribution intact.

### Update models after a TokenHarbor catalog change

1. `curl -H "Authorization: Bearer $TOKENHARBOR_API_KEY" https://tokenharbor.ai/v1/models`
2. Compare `covered_by_plans` and `:free` ids; update `app/config/phchat.ts` and the env values.
3. Rebuild/deploy and confirm the model selector shows the new list.

## Cost control

| Item | Cost |
| --- | --- |
| Vercel Hobby hosting | $0 |
| Neon Postgres (free tier) | $0 |
| NextChat / phChat software | $0 (MIT) |
| TokenHarbor Free API | $0 (rolling 7-day allowance, `:free` models) |
| TokenHarbor Agent Pass | Existing subscription ($10 included usage / month, released $2.50 per 7-day window) |
| Paid databases / storage / monitoring | $0 |

**Remaining billing risks to be aware of (configure in TokenHarbor dashboard):**

- Agent Pass usage is metered against the included allowance. If the account has **“Keep working after my pass allowance runs out”** enabled and has wallet balance, calls continue from the balance at the discounted rate. Keep that toggle off and keep the wallet at $0 to guarantee no extra spend.
- Set a low **monthly spending cap** on the API key (Dashboard → API keys → key limits) so a leaked key or unexpected usage cannot exceed it.
- Every logged-in user shares the owner's TokenHarbor allowance, so only share invite codes with people you trust. Remove a user's sessions (`--reset-password` or DB delete) if access should be revoked.
- phChat's allowlist only permits Free (`:free`) models and Agent Pass models, so Office/Frontier-only or wallet-billed models cannot be called through phChat.

## Known limitations

- Accounts are invite-only and have no email verification or password-reset email flow; the owner manages accounts and passwords via `scripts/create-user.mjs`.
- Conversation payloads over 2 MB (e.g., conversations with many embedded base64 images) are not synced to Postgres; images uploaded via the service-worker cache stay local to the browser.
- The in-memory rate limiter is best-effort per Vercel function instance; Vercel's platform DDoS protection is the primary layer.
- Free-model allowance is a rolling 7-day window; when exhausted, `:free` models return HTTP 429 until reset (handled gracefully by the UI). Agent Pass models are unaffected.
- Long responses are bounded by Vercel Hobby's 300 s function duration (`maxDuration = 300`).
- TokenHarbor's free routes have a different data policy from paid routes (free-route prompts may be retained/used for improvement; paid Pass routes are not used for training). Check TokenHarbor's privacy policy before sending sensitive data on free models.
- Reasoning output appears only when the selected model returns reasoning content; reasoning-effort selection is not exposed in the UI.
- Upstream NextChat features tied to other providers (Stable Diffusion, plugins marketplace, MCP, sharing) are disabled by design.

## Attribution & License

phChat is a fork of [NextChat](https://github.com/ChatGPTNextWeb/NextChat) (originally ChatGPT-Next-Web), licensed under the **MIT License**. The original [`LICENSE`](./LICENSE) file and copyright notice are preserved. phChat-specific changes are also released under the MIT License.
