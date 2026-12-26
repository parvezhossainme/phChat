<div align="center">

<img src="./public/android-chrome-192x192.png" width="96" alt="phChat logo" />

# phChat

**Your personal multi-model AI assistant.**

A private, password-protected chat interface for [TokenHarbor](https://tokenharbor.ai) models, built on a fork of [NextChat](https://github.com/ChatGPTNextWeb/NextChat).

[Live app](https://phchat-pink.vercel.app) · [Repository](https://github.com/parvezhossainme/phChat) · [Upstream NextChat](https://github.com/ChatGPTNextWeb/NextChat)

</div>

---

## Overview

phChat is a personal deployment of NextChat configured for one user:

- **One API provider** — every model goes through TokenHarbor's OpenAI-compatible endpoint. No OpenAI, Anthropic, Google or DeepSeek subscriptions are required.
- **Free models by default** — new conversations start on the best verified free model (`deepseek-v4.1-flash:free`).
- **Agent Pass models** — all 24 models covered by the TokenHarbor Agent Pass are available and clearly labelled.
- **Server-enforced allowlist** — only verified Free / Agent Pass models can be called. Office/Frontier-only and wallet-billed models are hidden and rejected server-side; phChat never falls back to a billable model.
- **Private by default** — a strong access password protects the API, the TokenHarbor key lives only on the server, and conversation history stays in the browser.
- **Zero additional monthly cost** — Vercel Hobby (free) + TokenHarbor Free allowance and Agent Pass. No paid databases, storage, monitoring or dependencies.

## Features

- Streaming AI responses (SSE), stop generation, regenerate, edit messages
- Multiple conversations with local history (IndexedDB)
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
3. Commit, push to `main`, and let Vercel redeploy.

## Environment variables

Copy `.env.template` to `.env.local` for local development. Set the same variables in **Vercel → Project → Settings → Environment Variables** (Production).

| Variable | Example / placeholder | Purpose |
| --- | --- | --- |
| `OPENAI_API_KEY` | `thk_live_...` | TokenHarbor Universal Key. **Server-only secret.** |
| `BASE_URL` | `https://tokenharbor.ai` | TokenHarbor base URL (no `/v1` suffix). |
| `CODE` | strong random password | Access password for the app/API. Comma-separate for multiple codes. |
| `HIDE_USER_API_KEY` | `1` | Reject client-supplied API keys. |
| `ENABLE_BALANCE_QUERY` | `0` | Disable balance/usage queries. |
| `DISABLE_FAST_LINK` | `1` | Ignore settings embedded in URLs. |
| `CUSTOM_MODELS` | `-all,+<id>@OpenAI=<name>,...` | Server-provided model list for the UI. |
| `DEFAULT_MODEL` | `deepseek-v4.1-flash:free` | Default model for new conversations. |
| `VISION_MODELS` | comma-separated ids | Authoritative list of image-capable models. |
| `ENABLE_MCP` | *(empty)* | MCP stays disabled. |
| `WHITE_WEBDAV_ENDPOINTS` | *(empty)* | WebDAV sync stays disabled unless explicitly configured. |

`app/config/server.ts` treats `1`/`true` as enabled for the boolean flags, so `ENABLE_BALANCE_QUERY=0` really disables balance queries.

> Never commit `.env.local` or real credentials. `.env.local` is git-ignored.

## Security model

- **Password gate** — the UI redirects to `/#/auth` until the access password is entered; the password is verified server-side via `POST /api/auth/verify` (rate-limited to 10 attempts/min per IP). The client stores the password locally only to send it as `Authorization: Bearer nk-<code>` with API calls.
- **Server-side secrets** — `OPENAI_API_KEY` is injected by `app/api/auth.ts` into the upstream request and is never returned by `/api/config`, included in client bundles, or logged. Access codes and API keys are never logged.
- **API hardening**
  - Only `POST /api/openai/v1/chat/completions` and `GET /api/openai/v1/models` are allowed.
  - Model allowlist enforced in `app/api/common.ts` and `app/api/openai.ts` using `app/config/phchat.ts`; unknown models return `403` with no upstream call.
  - Upstream URL comes only from server env `BASE_URL` (must be HTTPS); client `x-base-url` and other overrides are ignored.
  - Generic proxy (`app/api/proxy.ts`), all non-OpenAI providers, Tencent, artifacts, Upstash and WebDAV endpoints require auth and/or are disabled.
  - Wildcard CORS headers and external Next.js rewrites (`/api/proxy/*`, `/sharegpt`, `/google-fonts`) removed.
  - Best-effort per-IP rate limiting (60 chat requests/min) and 8 MB body cap.
  - `fail-closed`: if `CODE` or `OPENAI_API_KEY` is missing, API requests are rejected.
- **Privacy**
  - No Google Analytics, Tag Manager, Vercel Analytics/Speed Insights, GitHub update checks, Google Fonts requests, plugin CDN fetches, emoji CDN or sharegpt uploads.
  - Conversations, settings and access code stay in the browser (IndexedDB). Nothing is stored on the server.
  - `robots.txt` disallows crawling; page metadata sets `noindex`.
  - Security headers: `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`.

## Local development

Requirements: Node.js 18.17+ (Node 22 LTS recommended on Vercel), Yarn 1.x.

```bash
cp .env.template .env.local   # fill in OPENAI_API_KEY and CODE
./run.sh                      # installs deps if needed, builds and starts on :3000
```

Other modes:

```bash
./run.sh dev                  # Next.js dev server
./run.sh build                # build only
PORT=4000 ./run.sh            # custom port
```

Open `http://localhost:3000`, enter the password from `CODE`, and start chatting.

## Deployment (Vercel Hobby)

1. Vercel project **phchat** is connected to `https://github.com/parvezhossainme/phChat`, production branch `main`.
2. Framework preset: **Next.js**. Install command `yarn install`, build command `yarn build`, output handled by Next.js.
3. Add the environment variables above to **Production** (and Preview if desired).
4. Push to `main` → automatic production deployment. HTTPS is enabled by Vercel.
5. Production URL: `https://phchat-pink.vercel.app` (`phchat.vercel.app` is already taken by another Vercel account, so Vercel assigned the `phchat-pink` subdomain).

No paid add-ons, databases, storage or monitoring are used.

## Maintenance

### Rotate the TokenHarbor API key

1. In TokenHarbor Dashboard → API keys, create a **new** key (optionally set a per-key monthly spend cap).
2. Update `OPENAI_API_KEY` in Vercel → Settings → Environment Variables (Production).
3. Trigger a redeploy (Deployments → ⋯ → Redeploy, or push an empty commit).
4. Verify chat works, then **revoke the old key** in TokenHarbor.
5. Update your local `.env.local` if you develop locally.

### Change the access password

1. Generate a new strong password (24+ characters, mixed case + digits).
2. Update `CODE` in Vercel env and redeploy. The old password stops working immediately.
3. On each device, open `/#/auth`, enter the new password (or clear the site's browser storage).
4. For multiple passwords, use a comma-separated list: `CODE=pass1,pass2`.

### Deploy and roll back

- **Deploy:** push to `main` (or run `vercel --prod` from a logged-in CLI).
- **Roll back:** Vercel → Project → Deployments → select a previous healthy deployment → **Promote to Production**. Or revert the commit on `main` and push.
- **Local verification before push:** `npx yarn@1.22.19 build`, then run the security checks (unauthenticated API → 401, disallowed model → 403).

### Sync with upstream NextChat

Automatic upstream updates are intentionally **not** enabled, because they could overwrite phChat's security hardening and branding.

To pull upstream changes manually:

```bash
git remote add upstream https://github.com/ChatGPTNextWeb/NextChat.git   # once
git fetch upstream
git log --oneline main..upstream/main        # review
git checkout -b sync-upstream
git merge upstream/main                       # resolve conflicts carefully
# re-verify: app/api/auth.ts, app/api/common.ts, app/api/openai.ts,
# app/api/[provider]/[...path]/route.ts, app/config/phchat.ts,
# app/config/server.ts, next.config.mjs, app/components/auth.tsx,
# app/components/home.tsx, app/layout.tsx, public/plugins.json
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
| NextChat / phChat software | $0 (MIT) |
| TokenHarbor Free API | $0 (rolling 7-day allowance, `:free` models) |
| TokenHarbor Agent Pass | Existing subscription ($10 included usage / month, released $2.50 per 7-day window) |
| Databases / storage / monitoring | $0 — none used |

**Remaining billing risks to be aware of (configure in TokenHarbor dashboard):**

- Agent Pass usage is metered against the included allowance. If the account has **“Keep working after my pass allowance runs out”** enabled and has wallet balance, calls continue from the balance at the discounted rate. Keep that toggle off and keep the wallet at $0 to guarantee no extra spend.
- Set a low **monthly spending cap** on the API key (Dashboard → API keys → key limits) so a leaked key or unexpected usage cannot exceed it.
- phChat's allowlist only permits Free (`:free`) models and Agent Pass models, so Office/Frontier-only or wallet-billed models cannot be called through phChat.

## Known limitations

- Single shared password (no per-user accounts); the UI shell is public, but all data and API access require the password. Conversation data lives only in each browser's local storage.
- The in-memory rate limiter is best-effort per Vercel function instance; Vercel's platform DDoS protection is the primary layer.
- Free-model allowance is a rolling 7-day window; when exhausted, `:free` models return HTTP 429 until reset (handled gracefully by the UI). Agent Pass models are unaffected.
- Long responses are bounded by Vercel Hobby's 300 s function duration (`maxDuration = 300`).
- TokenHarbor's free routes have a different data policy from paid routes (free-route prompts may be retained/used for improvement; paid Pass routes are not used for training). Check TokenHarbor's privacy policy before sending sensitive data on free models.
- Reasoning output appears only when the selected model returns reasoning content; reasoning-effort selection is not exposed in the UI.
- Upstream NextChat features tied to other providers (Stable Diffusion, plugins marketplace, MCP, sharing) are disabled by design.

## Attribution & License

phChat is a fork of [NextChat](https://github.com/ChatGPTNextWeb/NextChat) (originally ChatGPT-Next-Web), licensed under the **MIT License**. The original [`LICENSE`](./LICENSE) file and copyright notice are preserved. phChat-specific changes are also released under the MIT License.
