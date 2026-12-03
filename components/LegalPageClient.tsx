"use client";

import Link from "next/link";
import { ArrowLeft, FileText, ShieldCheck } from "lucide-react";
import { useLanguage } from "./LanguageProvider";

interface LegalSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

const PRIVACY_CONTENT: Record<
  "zh" | "en",
  {
    title: string;
    subtitle: string;
    updatedAt: string;
    sections: LegalSection[];
  }
> = {
  zh: {
    title: "隐私政策",
    subtitle:
      "本隐私政策说明 VoxoraTTS 如何收集、使用、存储及保护您的个人信息与语音合成数据。",
    updatedAt: "最后更新日期：2026 年 12 月 1 日",
    sections: [
      {
        heading: "1. 我们收集的信息",
        paragraphs: [
          "当您使用 VoxoraTTS 语音合成服务时，我们仅收集提供和保障服务正常运行所必需的最少信息：",
        ],
        bullets: [
          "账号信息：当您通过邮箱注册或 Google OAuth 2.0 登录时，我们会收集您的电子邮箱、昵称、头像 URL 及加密后的密码哈希（使用 PBKDF2-SHA256 加盐存储，不保存明文密码）。",
          "合成任务数据：您提交用于语音合成的文本内容、所选音色、语速/风格参数、字符数统计及生成的 MP3 音频文件。",
          "支付与账单记录：当您购买积分包或订阅月度会员时，支付流程完全由 Stripe 处理。我们仅保存 Stripe 客户 ID、订阅状态与积分流水，不接触或存储您的完整银行卡号或安全码。",
          "安全与防刷日志：为防止自动化滥用，我们在请求层面使用人机安全校验及 IP 频率限制，仅在必要周期内记录脱敏的频控计数。",
        ],
      },
      {
        heading: "2. 信息的使用方式",
        paragraphs: ["我们收集的信息仅用于以下目的："],
        bullets: [
          "执行文本转语音（TTS）合成、提供在线试听及 MP3 下载；",
          "管理您的账号登录态、积分余额、消费明细与自动失败退款；",
          "利用去重缓存加速相同文本的合成响应；",
          "防范恶意刷量、保障平台稳定性并履行法律法规要求。",
        ],
      },
      {
        heading: "3. 第三方语音模型与云端服务商",
        paragraphs: [
          "为完成语音合成与云端托管，您的相关请求数据会按最小必要原则传输至以下合规服务商：",
        ],
        bullets: [
          "云端托管与安全服务商：用于服务托管、数据存储、音频文件分发与人机安全验证；",
          "语音合成模型提供方（按您选择的音色调用）：Google Cloud Text-to-Speech、Xiaomi MiMo-TTS、BreezeBlue API 或平台配置的开源 TTS 节点；",
          "Stripe：用于安全处理在线付款与订阅管理；",
          "Google / GitHub OAuth：仅在您主动选择第三方账号登录时用于身份认证。",
        ],
      },
      {
        heading: "4. 数据保留期限（云端音频自动清理）",
        paragraphs: [
          "我们遵循“最小化留存”原则，生成的音频文件在云端按用户等级自动过期清理：",
        ],
        bullets: [
          "免费 / 匿名用户：生成的 MP3 音频与缓存仅保存 1 天（24 小时），到期后由系统自动永久删除；",
          "付费用户（月度会员或已购积分包用户）：生成的 MP3 音频保留 30 天（1 个月），到期后自动清理，请及时下载重要音频；",
          "账号与积分流水记录将在您的账号存续期间保留，以便对账与售后核查。",
        ],
      },
      {
        heading: "5. Cookie 与本地存储",
        paragraphs: [
          "我们使用必要的 HttpOnly 加密会话 Cookie 维持您的登录状态，并使用浏览器 localStorage 保存您的界面语言偏好（中文 / English）。若未来接入广告或分析服务，我们会提前更新本政策并提供相应告知。",
        ],
      },
      {
        heading: "6. 您的权利与账号注销",
        paragraphs: [
          "您有权查询、更正您的账号信息，或申请删除您的账号及相关个人数据。如需行使数据权利或有任何隐私疑问，请通过下方联系方式与我们取得联系。",
        ],
      },
      {
        heading: "7. 隐私政策的更新与联系方式",
        paragraphs: [
          "我们可能会随着业务发展与法规变化适时更新本隐私政策，更新后将在本页面公布并标注最新日期。如对本政策有任何疑问、数据删除请求或功能反馈，请发送邮件至官方支持邮箱 support@voxoratts.com，或通过项目主页（https://github.com/homxuwang/VoxoraTTS）联系我们。",
        ],
      },
    ],
  },
  en: {
    title: "Privacy Policy",
    subtitle:
      "This Privacy Policy explains how VoxoraTTS collects, uses, stores, and protects your personal information and text-to-speech data.",
    updatedAt: "Last updated: December 1, 2026",
    sections: [
      {
        heading: "1. Information We Collect",
        paragraphs: [
          "We collect only the minimum information necessary to operate, secure, and improve VoxoraTTS:",
        ],
        bullets: [
          "Account Information: When you register with email or sign in via Google/GitHub OAuth, we store your email address, display name, avatar URL, and salted password hash (we never store plaintext passwords).",
          "Synthesis Data: Text prompts submitted for speech generation, selected voice IDs, speed/style parameters, character counts, and resulting MP3 audio files.",
          "Billing & Credits: Payments are processed exclusively by Stripe. We store only Stripe customer/subscription identifiers and your credit ledger—never full payment card details.",
          "Security & Anti-Abuse Signals: Automated bot-verification tokens and temporary IP/user rate-limit counters used strictly to prevent abuse.",
        ],
      },
      {
        heading: "2. How We Use Your Information",
        paragraphs: ["We use your information solely to:"],
        bullets: [
          "Synthesize text into MP3 audio, enable playback, and provide downloads;",
          "Authenticate your account, manage credit balances, and issue automatic refunds if an upstream synthesis fails;",
          "Cache repeated requests to reduce latency and save user credits;",
          "Protect the platform against bots, spam, and fraudulent traffic.",
        ],
      },
      {
        heading: "3. Third-Party Cloud & AI Voice Providers",
        paragraphs: [
          "Depending on the voice you select, your text input and technical request data are processed by trusted third-party processors:",
        ],
        bullets: [
          "Cloud hosting & security providers for compute, database storage, audio file delivery, and bot protection;",
          "Upstream TTS providers corresponding to your selected voice: Google Cloud Text-to-Speech, Xiaomi MiMo-TTS, BreezeBlue API, or configured open-source TTS servers;",
          "Stripe for payment checkout and subscription management;",
          "Google / GitHub OAuth when you choose to sign in with a third-party account.",
        ],
      },
      {
        heading: "4. Audio Retention & Automatic Deletion",
        paragraphs: [
          "Synthesized audio files stored in the cloud are automatically expired and permanently deleted according to your account tier:",
        ],
        bullets: [
          "Free & Anonymous Users: Generated MP3 files and cached entries are retained for 1 day (24 hours) and then automatically deleted;",
          "Paid Users (Monthly Subscribers & Credit Pack Buyers): Generated MP3 files are retained for 30 days (1 month) before automatic deletion. Please download files you wish to keep long-term;",
          "Account and credit transaction records are kept while your account remains active for billing accuracy and auditability.",
        ],
      },
      {
        heading: "5. Cookies & Local Storage",
        paragraphs: [
          "We use strictly necessary HttpOnly signed session cookies for authentication and browser localStorage to remember your UI language preference (English / Chinese).",
        ],
      },
      {
        heading: "6. Your Rights & Contact",
        paragraphs: [
          "You may request access to, correction of, or deletion of your account data at any time. For privacy inquiries, support, or deletion requests, please email us at support@voxoratts.com or reach out via https://github.com/homxuwang/VoxoraTTS.",
        ],
      },
    ],
  },
};

const TERMS_CONTENT: Record<
  "zh" | "en",
  {
    title: string;
    subtitle: string;
    updatedAt: string;
    sections: LegalSection[];
  }
> = {
  zh: {
    title: "用户服务协议",
    subtitle:
      "欢迎使用 VoxoraTTS。在使用本网站及 AI 语音合成服务前，请仔细阅读并同意以下条款。",
    updatedAt: "最后更新日期：2026 年 12 月 1 日",
    sections: [
      {
        heading: "1. 服务说明与条款接受",
        paragraphs: [
          "VoxoraTTS 是一个基于云计算与多模型接口的文本转语音（Text-to-Speech）在线平台，提供免费版（Google Cloud TTS / 开源 TTS）与收费版（Xiaomi MiMo-V2.5-TTS / BreezeBlue v2）服务。",
          "您访问本网站、注册账号或点击生成语音，即视为您已充分阅读、理解并同意受本协议及《隐私政策》的约束。",
        ],
      },
      {
        heading: "2. 账号注册与使用规范",
        paragraphs: [
          "您应妥善保管自己的账号与密码，对账号下的所有操作负责。为保障免费资源的公平使用，严禁通过自动化脚本、批量注册小号、绕过人机安全验证或恶意并发请求等方式刷取免费额度或赠送积分；如发现滥用行为，我们有权在不事先通知的情况下限制频率、清空异常积分或封禁账号。",
        ],
      },
      {
        heading: "3. 禁止内容与合规使用要求",
        paragraphs: [
          "您承诺仅将 VoxoraTTS 用于合法、合规的用途，不得输入、生成或传播以下内容：",
        ],
        bullets: [
          "违反适用法律法规、危害国家安全、暴力恐怖、色情低俗、仇恨歧视或诽谤他人的内容；",
          "未经授权冒充真实个人、公众人物或机构进行诈骗、误导性虚假信息传播（Deepfake 欺诈）或骚扰电话；",
          "侵犯第三方著作权、商标权、肖像权、声音权或其他合法权益的文本与音频内容。",
        ],
      },
      {
        heading: "4. 积分、付费套餐与退款规则",
        paragraphs: [
          "免费注册赠送的 100 体验积分仅用于体验收费语音模型，不可提现或转让。购买的一次性积分包永久有效；月度会员按月周期自动续费，您可随时在 Stripe 订阅管理中取消后续周期扣费。",
          "若因上游模型故障导致某次付费合成失败，系统将自动全额退还本次扣除的积分。因数字虚拟积分一经消耗难以逆转，已成功消费的积分原则上不支持现金退款（适用法律另有强制规定的除外）。",
        ],
      },
      {
        heading: "5. 音频留存与下载责任",
        paragraphs: [
          "免费用户生成的音频在云端仅保留 1 天（24 小时），付费用户保留 30 天（1 个月），到期后由系统自动永久清除。请务必在有效期内自行下载并备份所需 MP3 文件，因超期清理导致的文件丢失平台不承担恢复责任。",
        ],
      },
      {
        heading: "6. 知识产权与开源声明",
        paragraphs: [
          "您对您合法输入并生成的音频内容享有使用权（需同时遵守对应上游语音模型的使用条款，并确保原始文本不侵犯他人权利）。",
          "VoxoraTTS 项目源码基于 Apache License 2.0 开源协议发布，保留原作者署名（Copyright 2026 homxuwang）。",
        ],
      },
      {
        heading: "7. 免责声明与服务变更",
        paragraphs: [
          "本服务按“现状（AS IS）”提供。受限于上游 AI 模型可用性、网络波动及第三方云服务状态，我们不保证服务完全无中断，也不对因不可抗力或第三方接口故障引起的间接损失承担赔偿责任。我们保留根据运营情况调整功能、模型列表、免费额度及定价的权利。",
        ],
      },
    ],
  },
  en: {
    title: "Terms of Service",
    subtitle:
      "Welcome to VoxoraTTS. Please read these Terms of Service carefully before using our AI Text-to-Speech platform.",
    updatedAt: "Last updated: December 1, 2026",
    sections: [
      {
        heading: "1. Acceptance of Terms",
        paragraphs: [
          "VoxoraTTS provides cloud-based AI Text-to-Speech synthesis across Free models (Google Cloud TTS / Open-Source TTS) and Paid models (Xiaomi MiMo-V2.5-TTS / BreezeBlue v2). By accessing the site, creating an account, or generating audio, you agree to be bound by these Terms and our Privacy Policy.",
        ],
      },
      {
        heading: "2. Accounts & Fair Use",
        paragraphs: [
          "You are responsible for maintaining the security of your account credentials. Automated scraping, bulk account creation to farm free trial credits, bypassing bot-verification or rate limits, and abusive traffic patterns are strictly prohibited and may result in immediate throttling or account suspension.",
        ],
      },
      {
        heading: "3. Prohibited Content & Acceptable Use",
        paragraphs: [
          "You agree not to submit text or distribute generated audio that:",
        ],
        bullets: [
          "Violates any applicable law or promotes violence, hate speech, harassment, or illegal acts;",
          "Impersonates real individuals, public figures, or organizations without authorization for fraud, phishing, or deceptive misinformation;",
          "Infringes upon third-party copyrights, trademarks, publicity rights, or voice rights.",
        ],
      },
      {
        heading: "4. Credits, Subscriptions & Refunds",
        paragraphs: [
          "Free signup trial credits (100 credits) have no cash value and are non-transferable. Purchased one-time credit packs never expire. Monthly subscriptions renew automatically until canceled. If a paid synthesis job fails upstream, deducted credits are automatically refunded to your account balance. Consumed digital credits are generally non-refundable except where required by law.",
        ],
      },
      {
        heading: "5. Storage Retention & Backups",
        paragraphs: [
          "Audio files generated by Free/Anonymous users are stored in the cloud for 1 day (24 hours) only, while Paid users retain audio for 30 days (1 month). Files are permanently purged upon expiration—please download and back up any audio you need to keep.",
        ],
      },
      {
        heading: "6. Intellectual Property & Open Source",
        paragraphs: [
          "Subject to your compliance with these Terms and upstream model terms, you may use the audio you lawfully generate for personal or commercial projects. The VoxoraTTS software is open-sourced under the Apache License 2.0 with author attribution preserved (Copyright 2026 homxuwang).",
        ],
      },
      {
        heading: "7. Disclaimer & Changes",
        paragraphs: [
          "The service is provided on an 'AS IS' and 'AS AVAILABLE' basis without warranties of any kind. We reserve the right to modify available models, rate limits, pricing, or these Terms with updated dates posted on this page.",
        ],
      },
    ],
  },
};

export function LegalPageClient({ type }: { type: "privacy" | "terms" }) {
  const { locale } = useLanguage();
  const isZh = locale === "zh";
  const doc =
    type === "privacy" ? PRIVACY_CONTENT[locale] : TERMS_CONTENT[locale];
  const Icon = type === "privacy" ? ShieldCheck : FileText;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 transition-colors hover:text-stone-950"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {isZh ? "返回语音工作室" : "Back to Voice Studio"}
        </Link>

        <div className="flex items-center gap-3 text-xs">
          <Link
            href="/privacy"
            className={
              type === "privacy"
                ? "font-semibold text-teal-800 underline underline-offset-4"
                : "text-stone-500 hover:text-stone-900"
            }
          >
            {isZh ? "隐私政策" : "Privacy Policy"}
          </Link>
          <span className="text-stone-300">·</span>
          <Link
            href="/terms"
            className={
              type === "terms"
                ? "font-semibold text-teal-800 underline underline-offset-4"
                : "text-stone-500 hover:text-stone-900"
            }
          >
            {isZh ? "用户协议" : "Terms of Service"}
          </Link>
        </div>
      </div>

      <article className="studio-surface rounded-2xl p-6 sm:p-10">
        <header className="border-b border-[#e6e9e5] pb-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#dfe3de] bg-[#f4f7f5] px-3 py-1 font-mono text-[11px] font-medium text-teal-800">
            <Icon className="h-3.5 w-3.5" />
            <span>VoxoraTTS</span>
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-[-0.03em] text-[#0e1413] sm:text-3xl">
            {doc.title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#55615e]">
            {doc.subtitle}
          </p>
          <p className="mt-2 font-mono text-xs text-[#818c89]">
            {doc.updatedAt}
          </p>
        </header>

        <div className="mt-8 space-y-7">
          {doc.sections.map((sec) => (
            <section key={sec.heading} className="space-y-2.5">
              <h2 className="text-base font-semibold text-stone-950">
                {sec.heading}
              </h2>
              {sec.paragraphs.map((p, idx) => (
                <p
                  key={idx}
                  className="text-sm leading-relaxed text-stone-700"
                >
                  {p}
                </p>
              ))}
              {sec.bullets && (
                <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-stone-700">
                  {sec.bullets.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
        <div className="mt-8 border-t border-stone-200/80 pt-6 text-xs text-stone-600">
          {isZh ? (
            <>
              官方支持与反馈邮箱：{" "}
              <a
                href="mailto:support@voxoratts.com?subject=VoxoraTTS%20%E6%94%AF%E6%8C%81%E4%B8%8E%E5%8F%8D%E9%A6%88"
                className="font-mono font-semibold text-teal-800 underline underline-offset-2 hover:text-teal-950"
              >
                support@voxoratts.com
              </a>
            </>
          ) : (
            <>
              Official support & feedback email:{" "}
              <a
                href="mailto:support@voxoratts.com?subject=VoxoraTTS%20Support%20%26%20Feedback"
                className="font-mono font-semibold text-teal-800 underline underline-offset-2 hover:text-teal-950"
              >
                support@voxoratts.com
              </a>
            </>
          )}
        </div>
      </article>
    </div>
  );
}
