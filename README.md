# VoxoraTTS

> **免费 & 收费 AI 语音合成 SaaS 平台（Cloudflare Workers + D1 + R2） | Free & Paid AI Text-to-Speech SaaS on Cloudflare**

[![License](https://img.shields.io/badge/License-Apache%202.0-teal.svg)](./LICENSE)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-black.svg)](https://nextjs.org/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1%20%2B%20R2-F38020.svg)](https://developers.cloudflare.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue.svg)](https://www.typescriptlang.org/)

- **正式在线站点 / Live Production App**: https://voxoratts.com
- **每日 TTS 技术博客 / Daily TTS Blog**: https://voxoratts.com/blog
- **静态 UI 预览 / GitHub Pages Static Preview**: https://homxuwang.github.io/VoxoraTTS/
- **Cloudflare 一键上线手册 / Production Deployment Guide**: [CLOUDFLARE_DEPLOY.md](./CLOUDFLARE_DEPLOY.md)

## 项目简介 / Overview

- **中文**：**VoxoraTTS** 是一套基于 **Cloudflare（Workers + D1 + R2 + KV + Turnstile）** 构建的 **免费 & 收费** AI 文本转语音（TTS）SaaS 应用（零 Supabase 依赖）。**免费版**提供自然清晰人声（由 Google Cloud TTS 驱动）与合规的 Google AdSense 广告变现，并附带**新人免费引流套餐（注册即赠 100 限定收费积分）**；**收费专业版**支持 **Xiaomi MiMo-V2.5-TTS** 与 **BreezeBlue v2**（高表现力情感语音、Voice Design 指令提示与音频标签），结合 Stripe 积分包与月度订阅、Cloudflare KV 边缘缓存、Cloudflare R2 音频存储、邮箱注册/Google OAuth 2.0 以及 Cloudflare D1 原子积分账本。
- **English**: **VoxoraTTS** is a production-ready **Free & Paid** AI Text-to-Speech (TTS) SaaS built natively on **Cloudflare Workers + D1 + R2 + KV + Turnstile** (zero Supabase dependency). The **Free Plan** offers crisp voices (via Google Cloud TTS REST) with policy-compliant **Google AdSense** slots plus a **Free Starter Lead-Gen Plan (100 limited paid trial credits on signup)**, while **Paid Plans** unlock **Xiaomi MiMo-V2.5-TTS** & **BreezeBlue v2** (highly expressive voices, Voice Design prompting, and Audio Tags like `[laughs]`, `[whispers]`, `[sighs]`)—complete with Stripe billing, Cloudflare R2 audio CDN, email/Google OAuth 2.0, and atomic Cloudflare D1 credit accounting.

---

## Architecture Highlights / 核心架构

- **Zero-Supabase Cloudflare Native Stack**:
  - **Runtime**: Next.js 15 on **Cloudflare Workers** via `@opennextjs/cloudflare` (`wrangler.jsonc`).
  - **Database (`lib/db/d1.ts`)**: **Cloudflare D1** (SQLite) with atomic conditional credit deductions (`WHERE credits_balance >= ?`), idempotent refunds & Stripe webhook grants (`UNIQUE(type, reference_id)`), and automatic REST API fallback for local `next dev`.
  - **Authentication (`lib/auth/session.ts`, `app/api/auth/*`)**: Native **Google OAuth 2.0** + Web Crypto HMAC-SHA256 `HttpOnly` session cookies; new users are automatically provisioned in D1 with **100 Free Starter Pro credits**.
  - **Audio Storage (`lib/r2.ts`)**: Native zero-egress **Cloudflare R2 Binding (`AUDIO_BUCKET.put`)** on Workers with tiered retention prefixes (`tts/free/` auto-deleted after **1 day**, `tts/pro/` retained for **30 days** via `npm run r2:lifecycle`) and automatic `@aws-sdk/client-s3` fallback locally.
  - **Two-Tier Cache (`lib/cache.ts`)**: Native **Cloudflare KV Binding (`TTS_CACHE`)** + optional **Upstash Redis** (**1 day** free / **30 days** paid, namespaced by retention tier), checked **before** deducting credits.
- **Unified TTS Provider Layer (`lib/tts/`)**:
  - **Free Model (`GoogleCloudTTSProvider`, `lib/tts/google.ts`)**: Workers-native Web Crypto RS256 Service Account JWT + Google Cloud TTS REST API (`Standard` / `Wavenet` / `Neural2`, 500-char limit, zero gRPC bloat).
  - **Paid Model — Xiaomi MiMo (`MiMoTTSProvider`, `lib/tts/mimo.ts`)**: Calls Xiaomi MiMo's OpenAI-compatible `/v1/chat/completions` audio endpoint (`mimo-v2.5-tts` + `mimo-v2.5-tts-voicedesign`) supporting 9 official voices (`mimo_default`, `冰糖`, `茉莉`, `苏打`, `白桦`, `Mia`, `Chloe`, `Milo`, `Dean`) plus natural-language Voice Design.
  - **Paid Model — BreezeBlue (`BreezeBlueTTSProvider`, `lib/tts/breeze.ts`)**: `@breeze.blue/sdk` with weighted CJK billing (`CJK = 2 units`, `other = 1 unit`, `credits = Math.ceil(units / 10)`), UUID `Idempotency-Key`, and exponential backoff respecting `Retry-After` on `429` / `503`.
- **Anti-Abuse & Concurrency (`lib/ratelimit.ts`)**:
  - **Cloudflare Turnstile** verification on all Free Tier & email registration requests.
  - **Cloudflare KV + Upstash Sliding Window** rate limits (anonymous `3/min`, `10/day`; registered free `5/min`, `30/day`; max 3 signups/IP/day) + atomic Lua ZSET concurrency semaphore (`BREEZE_MAX_CONCURRENCY` with 60s safety TTL).

---

## Deploying to Cloudflare Workers

### 1. Install Dependencies & Login to Wrangler
```bash
npm install
npx wrangler login
```

### 2. Provision Cloudflare D1, R2, and KV
```bash
# 1) Create D1 Database (copy the returned database_id into wrangler.jsonc)
npx wrangler d1 create voxora-tts-db

# 2) Create R2 Bucket (then enable Public Access / Custom Domain in Cloudflare Dashboard)
npx wrangler r2 bucket create voxora-tts-audio

# 3) Create KV Namespace for edge TTS cache (copy the returned id into wrangler.jsonc)
npx wrangler kv namespace create TTS_CACHE
```

Update `database_id`, `id`, `NEXT_PUBLIC_APP_URL`, and `R2_PUBLIC_URL` in `wrangler.jsonc`.

> **R2 CORS Tip**: In Cloudflare Dashboard → **R2 → `voxora-tts-audio` → Settings → CORS Policy**, allow `GET` and `HEAD` from your Workers/custom domain so the waveform audio player and MP3 download work seamlessly.

### 3. Apply D1 SQL Migrations
```bash
# Local dev D1
npm run d1:migrate:local

# Production remote D1
npm run d1:migrate:remote
```

### 4. Configure Google OAuth 2.0 (Sign-In + 100 Free Trial Credits)
1. Open [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials).
2. Create an **OAuth 2.0 Client ID** (Web application).
3. Add Authorized Redirect URIs:
   - Local: `http://localhost:3000/api/auth/callback/google`
   - Production: `https://your-domain.com/api/auth/callback/google`
4. Generate a strong session secret: `openssl rand -hex 32` → `AUTH_SESSION_SECRET`.

### 5. Configure Google Cloud TTS Service Account (Workers REST API)
1. Enable **Cloud Text-to-Speech API** (`texttospeech.googleapis.com`) in Google Cloud Console.
2. Create a Service Account → **Keys → Add Key → JSON**.
3. Upload credentials as Wrangler Secrets (or put in `.dev.vars` locally):
   - **Option A**: `GOOGLE_CLOUD_CLIENT_EMAIL` + `GOOGLE_CLOUD_PRIVATE_KEY`
   - **Option B**: `GOOGLE_APPLICATION_CREDENTIALS_JSON` (base64-encoded JSON)

### 6. Set Cloudflare Worker Secrets & Deploy
```bash
# Set sensitive environment secrets on Cloudflare Workers
npx wrangler secret put AUTH_SESSION_SECRET
npx wrangler secret put GOOGLE_OAUTH_CLIENT_ID
npx wrangler secret put GOOGLE_OAUTH_CLIENT_SECRET
npx wrangler secret put GOOGLE_CLOUD_CLIENT_EMAIL
npx wrangler secret put GOOGLE_CLOUD_PRIVATE_KEY
npx wrangler secret put BREEZE_API_KEY
npx wrangler secret put MIMO_API_KEY
npx wrangler secret put TURNSTILE_SECRET_KEY
npx wrangler secret put STRIPE_SECRET_KEY
npx wrangler secret put STRIPE_WEBHOOK_SECRET
npx wrangler secret put STRIPE_PRICE_CREDITS_500
npx wrangler secret put STRIPE_PRICE_CREDITS_2000
npx wrangler secret put STRIPE_PRICE_PRO_MONTHLY
# Optional: Upstash Redis for sliding-window rate limit & BreezeBlue semaphore
npx wrangler secret put UPSTASH_REDIS_REST_URL
npx wrangler secret put UPSTASH_REDIS_REST_TOKEN

# Validate wrangler.jsonc placeholders, then build & deploy
npm run cf:check
npm run cf:deploy
```

> 完整一步步上线清单（包含 R2 CORS JSON、必填/可选 Secrets 分级、`/api/health` 绑定自检、Cloudflare WAF 限流规则与 GitHub Actions 自动部署 [`.github/workflows/cloudflare.yml`](./.github/workflows/cloudflare.yml)），请参阅 **[CLOUDFLARE_DEPLOY.md](./CLOUDFLARE_DEPLOY.md)**。

### 7. Stripe Webhook Setup
Point your Stripe Webhook endpoint to `https://your-domain.com/api/stripe/webhook` and subscribe to:
- `checkout.session.completed`
- `invoice.paid`
- `customer.subscription.deleted`

### Local Development
```bash
cp .env.example .dev.vars   # for `npm run cf:preview`
cp .env.example .env.local  # for `npm run dev`
npm run dev
```

---

## 开源协议与作者署名 / License & Attribution

- **中文**：本项目基于 **[Apache License 2.0](./LICENSE)** 开源发布。你可以自由使用、修改、分发和用于商业项目，但根据协议第 4 条要求，任何二次分发或衍生作品必须：
  1. 附带一份 [LICENSE](./LICENSE) 副本；
  2. 保留源码中的原始版权声明，并在修改过的文件中注明变更；
  3. **保留 [NOTICE](./NOTICE) 文件中的原作者署名声明**：
     `Copyright 2026 homxuwang (https://github.com/homxuwang)`
- **English**: Licensed under the **[Apache License, Version 2.0](./LICENSE)**. You are free to use, modify, distribute, and commercialize this software, provided that in accordance with Section 4 of the License, any redistribution or derivative work:
  1. Includes a copy of the [LICENSE](./LICENSE);
  2. Retains all original copyright notices and marks any modified files;
  3. **Preserves the author attribution notice in the [NOTICE](./NOTICE) file**:
     `Copyright 2026 homxuwang (https://github.com/homxuwang)`
