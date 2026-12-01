# VoxoraTTS

> **双引擎免费增值 AI 语音合成 SaaS 平台 | Dual-Engine Freemium AI Text-to-Speech SaaS**

[![License](https://img.shields.io/badge/License-Apache%202.0-teal.svg)](./LICENSE)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-black.svg)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue.svg)](https://www.typescriptlang.org/)

## 项目简介 / Overview

- **中文**：**VoxoraTTS** 是一套生产级、采用 **双引擎架构（Dual-Engine Architecture）** 的免费增值（Freemium）文本转语音（TTS）SaaS 应用。免费层基于 **Google Cloud TTS**（Standard / Neural2）承接公开流量并通过合规的 **Google AdSense** 广告位变现；专业层接入 **BreezeBlue API** 提供高表现力语音、Voice Design 指令提示与音频标签（Audio Tags），结合 Stripe 积分包与订阅、Upstash Redis 两级缓存与并发信号量、Cloudflare R2 音频存储、Turnstile 人机验证以及 Supabase 原子积分账本，打造开箱即用的商业化语音合成工作台。
- **English**: **VoxoraTTS** is a production-ready, freemium Text-to-Speech (TTS) SaaS application built on a **Dual-Engine Architecture**. Its **Free Tier** runs on **Google Cloud TTS** (Standard / Neural2) to absorb public traffic and monetize via policy-compliant **Google AdSense** display slots, while its **Pro Tier** leverages the **BreezeBlue API** for highly expressive voices, Voice Design prompting, and Audio Tags (`[laughs]`, `[whispers]`, `[sighs]`)—complete with Stripe credit packs & subscriptions, Upstash Redis two-tier caching & concurrency semaphore, Cloudflare R2 CDN audio storage, Cloudflare Turnstile anti-bot protection, and atomic PostgreSQL credit accounting on Supabase.

---

## Dual-Engine Breakdown / 双引擎架构

1. **Free Tier (`GoogleCloudTTSProvider`)**: Powered by **Google Cloud Text-to-Speech** (Standard & Neural2 voices in English & Chinese) with a 500-character limit, Cloudflare Turnstile verification, Upstash sliding-window IP rate limiting (`3/min`, `10/day`), and policy-compliant **Google AdSense** display slots.
2. **Pro Tier (`BreezeBlueTTSProvider`)**: Powered by the **BreezeBlue API** (`@breeze.blue/sdk`) featuring expressive voices, Voice Design instructions, Audio Tags (`[laughs]`, `[whispers]`, `[sighs]`), exact CJK weighted credit billing, idempotency keys, distributed Redis concurrency semaphore, and Stripe credit packs / ad-free Pro subscriptions.

---

## Architecture Highlights

- **Unified TTS Provider Layer (`lib/tts/`)**:
  - `GoogleCloudTTSProvider` (`lib/tts/google.ts`) — Standard & Neural2 voices, hard 500-char ceiling.
  - `BreezeBlueTTSProvider` (`lib/tts/breeze.ts`) — Weighted billing (`CJK = 2 units`, `other = 1 unit`, `credits = Math.ceil(units / 10)`), per-job UUID `Idempotency-Key`, and exponential backoff respecting `Retry-After` on `429 GENERATION_CONCURRENCY_EXCEEDED` and `503`.
- **Two-Tier Caching (`lib/cache.ts` + `lib/r2.ts`)**:
  - Normalizes text (trim + whitespace collapse) and computes `SHA256(provider | voiceId | normalizedText | outputFormat | canonicalExtraParams)`.
  - Checks Upstash Redis (`tts:cache:{hash}`) **before** deducting credits or calling upstream TTS APIs.
  - On miss: synthesizes MP3 → uploads to **Cloudflare R2** → caches CDN URL in Redis (`7 days` free / `30 days` Pro).
- **Anti-Abuse & Concurrency (`lib/ratelimit.ts`)**:
  - **Cloudflare Turnstile** verification on all Free Tier requests to `/api/tts/generate`.
  - **Upstash Sliding Window** anonymous IP limits (`3 req/min` & `10 req/day`).
  - **Atomic Lua ZSET Semaphore** enforcing `BREEZE_MAX_CONCURRENCY` with automatic 60-second safety lease expiration so serverless crashes never deadlock capacity.
- **Atomic PostgreSQL Credits (`supabase/migrations/0001_initial_schema.sql`)**:
  - Auto-provisions `profiles` with **100 trial credits** on signup.
  - `deduct_credits(p_user_id, p_amount, p_job_id)` uses `SELECT ... FOR UPDATE` row locking to prevent double-spend race conditions.
  - `refund_credits(p_user_id, p_amount, p_job_id)` atomically & idempotently refunds credits if upstream synthesis or storage fails.
  - `grant_purchased_credits(...)` atomically & idempotently fulfills Stripe Checkout & subscription renewal webhooks.

---

## Local Development Setup

### 1. Install Dependencies
```bash
npm install
cp .env.example .env.local
```

### 2. Run Supabase Migration & Enable Google OAuth
1. Create a project at [supabase.com](https://supabase.com).
2. Run the SQL migration in `supabase/migrations/0001_initial_schema.sql` via the **Supabase SQL Editor** (or `supabase db push`).
3. In **Authentication → Providers → Google**, enable Google OAuth and add:
   - Local redirect URL: `http://localhost:3000/auth/callback`
   - Production redirect URL: `https://your-domain.com/auth/callback`
4. Copy `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` into `.env.local`.

### 3. Configure Google Cloud TTS Service Account (Vercel-Ready)
Google Cloud TTS requires a GCP Service Account with the **Cloud Text-to-Speech API** enabled:

1. Open [Google Cloud Console](https://console.cloud.google.com/) and select or create a project.
2. Enable **Cloud Text-to-Speech API** (`texttospeech.googleapis.com`).
3. Navigate to **IAM & Admin → Service Accounts → Create Service Account** (e.g., `voxora-tts-runner`).
   - No elevated IAM roles are strictly required for standard TTS synthesis, or assign `Service Usage Consumer` (`roles/serviceusage.serviceUsageConsumer`).
4. Open the created service account → **Keys → Add Key → Create new key → JSON** and download the `.json` file.
5. Configure credentials in `.env.local` / Vercel using **either** option:
   - **Option A (Recommended for Vercel)**: Copy three fields from the JSON file:
     ```env
     GOOGLE_CLOUD_PROJECT_ID=your-gcp-project-id
     GOOGLE_CLOUD_CLIENT_EMAIL=voxora-tts-runner@your-gcp-project-id.iam.gserviceaccount.com
     GOOGLE_CLOUD_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
     ```
     *(Our provider automatically converts escaped `\n` sequences back into real newlines.)*
   - **Option B (Single Base64 Env Var)**:
     ```bash
     base64 -w 0 service-account.json
     ```
     Set `GOOGLE_APPLICATION_CREDENTIALS_JSON=<base64-output>` in Vercel.

### 4. Configure BreezeBlue, Cloudflare R2, Upstash Redis, Turnstile & Stripe
- **BreezeBlue**: Create an API key in the BreezeBlue Developer Console and set `BREEZE_API_KEY` and `BREEZE_MAX_CONCURRENCY` (e.g., `5`).
- **Cloudflare R2**:
  1. Create an R2 bucket (e.g., `voxora-tts-audio`) and attach a **Custom Domain** or enable `r2.dev` public access for `R2_PUBLIC_URL`.
  2. Configure a CORS rule on the R2 bucket allowing `GET`/`HEAD` from your app origin so the waveform audio player and MP3 download work seamlessly.
  3. Create an R2 API Token with Object Read & Write permissions and set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`.
- **Upstash Redis**: Create a Redis database at [console.upstash.com](https://console.upstash.com) and set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
- **Cloudflare Turnstile**: Create a Turnstile widget in the Cloudflare Dashboard and set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`.
- **Stripe**:
  1. Create three Prices in Stripe Dashboard:
     - Starter Pack (500 credits, one-time) → `STRIPE_PRICE_CREDITS_500`
     - Creator Pack (2,000 credits, one-time) → `STRIPE_PRICE_CREDITS_2000`
     - Pro Studio (Monthly recurring) → `STRIPE_PRICE_PRO_MONTHLY`
  2. Configure a Stripe Webhook pointing to `https://your-domain.com/api/stripe/webhook` subscribing to:
     - `checkout.session.completed`
     - `invoice.paid`
     - `customer.subscription.deleted`
  3. For local webhook testing:
     ```bash
     stripe listen --forward-to localhost:3000/api/stripe/webhook
     ```
- **Google AdSense** (optional): Set `NEXT_PUBLIC_ADSENSE_CLIENT_ID`, `NEXT_PUBLIC_ADSENSE_SLOT_TOP`, and `NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR`. Ads are automatically hidden for authenticated `pro` users.

### 5. Run Development Server
```bash
npm run dev
```

---

## Deploying to Vercel

1. Push this repository to GitHub and import it in [Vercel](https://vercel.com/new).
2. Add all environment variables from `.env.example` under **Project Settings → Environment Variables**.
   - Ensure `NEXT_PUBLIC_APP_URL` matches your production domain (`https://your-domain.com`).
   - Keep `GOOGLE_CLOUD_PRIVATE_KEY` quoted or use `GOOGLE_APPLICATION_CREDENTIALS_JSON` (base64) to avoid multiline copy-paste issues.
3. Verify `next.config.ts` includes `serverExternalPackages: ["@google-cloud/text-to-speech"]` (already preconfigured) so gRPC/protobuf assets run cleanly on Vercel Node.js Functions.
4. Update your Supabase Google OAuth Redirect URL and Stripe Webhook endpoint URL to your production Vercel domain.
5. Deploy — Vercel automatically builds with `next build` and deploys `/api/tts/generate` with `maxDuration = 60`.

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

