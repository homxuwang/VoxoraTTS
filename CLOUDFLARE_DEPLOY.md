# Cloudflare Workers + D1 + R2 发布清单 / Cloudflare Deployment Checklist

本项目已完成 **OpenNext for Cloudflare** 全栈打包验证（gzip 后 Worker 体积约 **1.37 MB**，可直接运行在 **Cloudflare Workers 免费套餐** 3 MiB 限额内）。

---

## 推荐方式（公开仓库安全）：通过 GitHub Actions 直接发布到 Cloudflare

如果你是**公开仓库（Public Repo）**，强烈建议直接使用仓库自带的 [`.github/workflows/cloudflare.yml`](./.github/workflows/cloudflare.yml) 从 GitHub 一键发布：

- **仓库代码 100% 保持干净**：[`wrangler.jsonc`](./wrangler.jsonc) 永远保留通用占位符，不需要提交任何个人 D1 ID、KV ID、域名或密钥；其他人克隆或 Fork 你的公开仓库完全不受影响。
- **Secrets / Variables 仅对你可见**：GitHub 的 `Settings → Secrets and variables → Actions` 不会被 `git clone` 或 Fork 带走，且该工作流**仅支持手动触发（`workflow_dispatch`）**，外部 PR 无法触发或读取你的任何密钥。
- **全自动建资源 + CI 临时注入**：只需在 GitHub Secrets 填入 **`CLOUDFLARE_API_TOKEN`** 和 **`CLOUDFLARE_ACCOUNT_ID`** 这 **2 个必填项**，[`scripts/cf-bootstrap.mjs`](./scripts/cf-bootstrap.mjs) 就会自动检查/创建 D1、KV、R2、开启 `r2.dev` 公开地址、配置浏览器 CORS、识别 `workers.dev` 域名并自动生成 `AUTH_SESSION_SECRET`；随后完成 D1 建表迁移、R2 生命周期（免费 1 天 / 付费 30 天）、OpenNext 发布与密钥同步，任务结束即销毁临时配置。

### 1. 只需在 Cloudflare 创建一个 API Token（1 分钟）
打开 Cloudflare 控制台右上角 **My Profile → API Tokens → Create Token → Create Custom Token**，勾选以下 5 项权限：
- `Account → Workers Scripts → Edit`
- `Account → D1 → Edit`
- `Account → Workers KV Storage → Edit`
- `Account → Workers R2 Storage → Edit`
- `Account → Account Settings → Read`

同时从 Cloudflare 控制台地址栏或首页右侧复制你的 **`Account ID`**（32 位字符）。
> 首次使用 R2 的账号，需先在 Cloudflare 控制台左侧点一次 **R2 Object Storage** 启用免费套餐（\$0/月，含 10 GB 存储）。

### 2. 在 GitHub 仓库添加这 2 个必填 Secret（其余均为可选）
进入 GitHub 仓库 → **Settings → Secrets and variables → Actions → Secrets**：

| 名称 | 必填 | 说明 |
| --- | :---: | --- |
| `CLOUDFLARE_API_TOKEN` | **必填** | 上一步创建的 Cloudflare API Token |
| `CLOUDFLARE_ACCOUNT_ID` | **必填** | Cloudflare 账号 ID |
| `GOOGLE_TTS_API_KEYS` | 推荐 | 逗号分隔的 Google Cloud API Keys（用于免费语音合成；也支持 `GOOGLE_APPLICATION_CREDENTIALS_JSON_1..3`） |
| `TURNSTILE_SECRET_KEY` | 可选 | Cloudflare Turnstile 防刷私钥（对应公开变量 `NEXT_PUBLIC_TURNSTILE_SITE_KEY`） |
| `GOOGLE_OAUTH_CLIENT_ID` / `GOOGLE_OAUTH_CLIENT_SECRET` | 可选 | Google 一键登录 |
| `GH_OAUTH_CLIENT_ID` / `GH_OAUTH_CLIENT_SECRET` | 可选 | GitHub 一键登录（GitHub 禁止自定义 Secret 以 `GITHUB_` 开头，工作流会自动映射为 Cloudflare 里的 `GITHUB_OAUTH_*`） |
| `EMAIL_FROM` + `RESEND_API_KEY`（或 `CLOUDFLARE_EMAIL_API_TOKEN`） | 可选 | 邮箱注册 6 位验证码发信 |
| `OPENSOURCE_TTS_BASE_URLS` / `OPENSOURCE_TTS_API_KEY` | 可选 | 免费海量版自建开源 TTS 兜底 |
| `MIMO_API_KEYS` / `BREEZE_API_KEYS` | 可选 | 收费模型密钥（支持逗号分隔多账户均流） |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` / `STRIPE_PRICE_*` | 可选 | Stripe 积分与会员支付 |

> 可选 **Variables**（自定义域名时才需要填，不填则自动使用 `workers.dev` 与 `r2.dev`）：
> `NEXT_PUBLIC_APP_URL`、`R2_PUBLIC_URL`、`NEXT_PUBLIC_TURNSTILE_SITE_KEY`、`CF_WORKER_NAME`、`CF_D1_DATABASE_NAME`、`CF_R2_BUCKET_NAME`、`CF_ENABLE_EMAIL_BINDING`。

### 3. 一键触发全自动配置与发布
进入 GitHub 仓库 → **Actions → Deploy to Cloudflare Workers → Run workflow**，约 1–2 分钟即可完成全部资源创建、建表、R2 生命周期/CORS 配置与线上发布，完成后在运行 Summary 中即可看到线上地址与 `/api/health` 诊断链接。

---

## 本地 CLI 方式（可选）：使用 Wrangler 手动发布

如果你更习惯从本地电脑发布（注意：本地修改 [`wrangler.jsonc`](./wrangler.jsonc) 后切勿把个人 ID 提交到公开仓库）：

### 第一步：安装依赖并登录 Wrangler

```bash
npm install
npx wrangler login
```

---

## 第二步：创建 Cloudflare D1、R2 与 KV 资源

依次执行下面 3 条命令，记录返回的 ID：

```bash
# 1. 创建 D1 SQLite 数据库（保存返回的 database_id）
npx wrangler d1 create voxora-tts-db

# 2. 创建 R2 音频存储桶
npx wrangler r2 bucket create voxora-tts-audio

# 3. 创建 KV 边缘缓存命名空间（保存返回的 id）
npx wrangler kv namespace create TTS_CACHE
```

然后打开项目根目录的 [`wrangler.jsonc`](./wrangler.jsonc)，替换以下 4 处占位符：
- `database_id` → 你的 D1 `database_id`
- `id` → 你的 KV `id`
- `NEXT_PUBLIC_APP_URL` → 你的线上域名（如 `https://tts.yourdomain.com`）
- `R2_PUBLIC_URL` → 你的 R2 公开访问域名（如 `https://audio.yourdomain.com`）

### 配置 R2 公开域名、CORS 与自动过期生命周期（必须）
1. 进入 **Cloudflare Dashboard → R2 → `voxora-tts-audio` → Settings**。
2. 在 **Public Access** 中绑定自定义域名（推荐 `audio.yourdomain.com`）或启用 `r2.dev`。
3. 在 **CORS Policy** 中粘贴以下规则（允许前端波形播放与 MP3 下载）：
```json
[
  {
    "AllowedOrigins": ["https://tts.yourdomain.com", "http://localhost:3000"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 86400
  }
]
```
4. **一键配置 R2 自动清理规则（免费用户仅保留 1 天，付费用户保留 30 天）**：
```bash
npm run r2:lifecycle
```
该命令会自动为 `voxora-tts-audio` 绑定两条 Cloudflare R2 原生生命周期规则（$0 额外费用）：
- `tts/free/`（免费 / 匿名用户）：**1 天后自动永久删除**
- `tts/pro/`（付费会员 / 已购积分包用户）：**30 天后自动永久删除**

---

## 第三步：执行远程 D1 建表迁移

```bash
npm run d1:migrate:remote
```

成功后将自动创建 `users`、`tts_jobs`、`credit_transactions` 三张表与幂等唯一索引。

---

## 第四步：配置 Cloudflare Secrets（密钥）

### 1. 必配核心密钥（认证 + 防刷 + 至少一个语音模型）
```bash
# 会话签名密钥（先用 `openssl rand -hex 32` 生成 64 位随机串）
npx wrangler secret put AUTH_SESSION_SECRET

# Cloudflare Turnstile 防刷（在 Cloudflare Dashboard → Turnstile 创建）
npx wrangler secret put TURNSTILE_SECRET_KEY

# 免费模型：支持在 Cloudflare 控制台直接填【API Key】或【服务账号 JSON】（均支持多账户自动均流）
# ✅ 最简单（适合直接在 Cloudflare Dashboard → Workers → Settings → Variables and Secrets 网页端添加 Secret）：
#    变量名：GOOGLE_TTS_API_KEYS
#    值（3个账户的 Google Cloud API Key 用逗号隔开）：AIzaSy...1,AIzaSy...2,AIzaSy...3
#    或用命令行：npx wrangler secret put GOOGLE_TTS_API_KEYS
#
# ✅ 方式 A（服务账号 JSON / Base64，同样可在网页端添加 Secret 或一键导入）：
npm run cf:google-accounts -- ./account1.json ./account2.json ./account3.json
# 或手动写入：
# npx wrangler secret put GOOGLE_APPLICATION_CREDENTIALS_JSON_1
# npx wrangler secret put GOOGLE_APPLICATION_CREDENTIALS_JSON_2
# npx wrangler secret put GOOGLE_APPLICATION_CREDENTIALS_JSON_3

# 可选：免费海量版自建开源 TTS（支持逗号分隔多节点 OPENSOURCE_TTS_BASE_URLS 均匀分流）
npx wrangler secret put OPENSOURCE_TTS_BASE_URL
# 多节点示例：npx wrangler secret put OPENSOURCE_TTS_BASE_URLS
# 如果你的开源 TTS 需要 Bearer 鉴权，再设置：
# npx wrangler secret put OPENSOURCE_TTS_API_KEY
```

> 客户端公开变量（`NEXT_PUBLIC_TURNSTILE_SITE_KEY`、`NEXT_PUBLIC_ADSENSE_CLIENT_ID` 等）可写入 `wrangler.jsonc` 的 `vars` 或在构建前以环境变量传入。

### 2. 收费模型密钥（同样支持多账户均分流量）
```bash
# 小米 MiMo-V2.5-TTS（单账户填 MIMO_API_KEY；3 账户逗号分隔填 MIMO_API_KEYS="sk-1,sk-2,sk-3"）
npx wrangler secret put MIMO_API_KEY
# 或多账户：npx wrangler secret put MIMO_API_KEYS

# BreezeBlue v2（单账户填 BREEZE_API_KEY；3 账户逗号分隔填 BREEZE_API_KEYS="k1,k2,k3"）
npx wrangler secret put BREEZE_API_KEY
# 或多账户：npx wrangler secret put BREEZE_API_KEYS
```

### 3. Google / GitHub 一键登录、邮箱验证码发信与 Stripe 支付（按需配置）
```bash
# Google OAuth 2.0（回调地址填 https://你的域名/api/auth/callback/google）
npx wrangler secret put GOOGLE_OAUTH_CLIENT_ID
npx wrangler secret put GOOGLE_OAUTH_CLIENT_SECRET

# GitHub OAuth App（https://github.com/settings/developers 创建，回调地址填 https://你的域名/api/auth/callback/github）
npx wrangler secret put GITHUB_OAUTH_CLIENT_ID
npx wrangler secret put GITHUB_OAUTH_CLIENT_SECRET

# 邮箱注册 6 位验证码发信（二选一）：
# 公共发件人地址（需为您已验证域名下的邮箱）：
npx wrangler secret put EMAIL_FROM
# 方式 A — Cloudflare Email Service（给任意外部用户发验证码需 Workers Paid $5/月，含 3,000 封/月）：
#   在 wrangler.jsonc 添加 send_email 绑定（name: "EMAIL"），或配置 REST Token：
#   npx wrangler secret put CLOUDFLARE_EMAIL_API_TOKEN
# 方式 B — Resend HTTP API（Workers 免费版即可给任意外部用户发验证码，$0 免费额度 3,000 封/月）：
npx wrangler secret put RESEND_API_KEY

# Stripe 积分包 & 月度会员（Webhook 地址填 https://你的域名/api/stripe/webhook）
npx wrangler secret put STRIPE_SECRET_KEY
npx wrangler secret put STRIPE_WEBHOOK_SECRET
npx wrangler secret put STRIPE_PRICE_CREDITS_500
npx wrangler secret put STRIPE_PRICE_CREDITS_2000
npx wrangler secret put STRIPE_PRICE_PRO_MONTHLY
```

### 4. 可选：Upstash Redis（高并发 BreezeBlue 分布式信号量）
> 未配置 Upstash Redis 时，免费版限流与音频缓存会自动使用 **Cloudflare KV (`TTS_CACHE`)** 兜底。
```bash
npx wrangler secret put UPSTASH_REDIS_REST_URL
npx wrangler secret put UPSTASH_REDIS_REST_TOKEN
```

---

## 第五步：检查配置并一键发布

```bash
# 1. 校验 wrangler.jsonc 是否还有占位符
npm run cf:check

# 2. 构建并发布到 Cloudflare Workers
npm run cf:deploy
```

---

## 第六步：发布后验收

打开 `https://你的域名/api/health` 查看实时诊断 JSON（不泄露任何密钥）：
- `bindings.d1 === true`、`bindings.r2 === true`、`bindings.kv === true`
- `models.googleCloudTts` / `models.xiaomiMiMoTts` / `models.breezeBlueTts` 显示 `true`
- `securityAndAuth.cloudflareTurnstile === true`、`securityAndAuth.sessionSecret === true`

### 进阶：在 Cloudflare WAF 中再加一道免费防刷护栏（推荐）
在 **Cloudflare Dashboard → Security → WAF → Rate limiting rules** 添加规则：
- 匹配路径：`URI Path equals /api/tts/generate` 或 `/api/auth/register`
- 策略：单 IP 每 10 秒超过 5 次直接拦截（Block / Managed Challenge），在请求到达 Workers 之前就挡掉恶意爬虫。

---

## 第七步：每日自动更新 TTS 博客（SEO / GEO 增长引擎）

仓库已内置 [`.github/workflows/daily-blog.yml`](./.github/workflows/daily-blog.yml)，每天**北京时间 09:00（UTC 01:00）**自动执行：
1. 优先从 [`content/blog/queue/`](./content/blog/queue/) 取出 1 篇预写的中英双语深度 TTS 模型文章发布到 `/blog`。
2. 预写队列发完后，若你在 GitHub Secrets 配置了 **`GEMINI_API_KEY`**（推荐，Google AI Studio 提供免费额度）或 **`OPENAI_API_KEY`**，脚本会自动按 [`content/blog/topics.json`](./content/blog/topics.json) 每日生成 1 篇结构化双语 TTS 文章（含对比表、FAQ 与 JSON-LD）。
3. 自动更新 `sitemap.xml` 与 `public/llms.txt`，并自动触发 `Deploy to Cloudflare Workers` 同步上线到线上域名。

