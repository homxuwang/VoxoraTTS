import { getCloudflareBindings, runInBackground } from "@/lib/cloudflare";
import {
  getCurrentMonthKey,
  getMonthlyAccountUsageSummary,
} from "@/lib/db/d1";
import { isEmailSenderConfigured, sendTransactionalEmail } from "@/lib/email";
import { getGoogleSkuBucket, loadGoogleAccountPool } from "./google";

export type GoogleQuotaGroup = "chirp3_hd" | "neural2" | "wavenet_standard";

/**
 * Default safe monthly free-tier caps PER Google Cloud project/account (95% of
 * Google Cloud's official free tier, leaving a 5% buffer to prevent accidental billing):
 * - Chirp 3: HD (`sku:F977-2280-6F1B`): 1,000,000 chars/mo free -> 950,000 cap
 * - Neural2 (`sku:FEBD-04B6-769B`):     1,000,000 chars/mo free -> 950,000 cap
 * - WaveNet + Standard (`sku:9D01-5995-B545` shared): 4,000,000 chars/mo free -> 3,800,000 cap
 */
const DEFAULT_PER_ACCOUNT_LIMITS: Record<GoogleQuotaGroup, number> = {
  chirp3_hd: 950_000,
  neural2: 950_000,
  wavenet_standard: 3_800_000,
};

const ALERT_THRESHOLDS = [80, 95, 100] as const;
const memoryThresholdSent = new Set<string>();

export interface GoogleQuotaGroupStatus {
  group: GoogleQuotaGroup;
  labelZh: string;
  labelEn: string;
  usedChars: number;
  limitChars: number;
  remainingChars: number;
  percentUsed: number;
  exhausted: boolean;
}

export interface GoogleFreeQuotaSnapshot {
  month: string;
  resetsAt: string;
  enforced: boolean;
  accountCount: number;
  allFreeExhausted: boolean;
  groups: Record<GoogleQuotaGroup, GoogleQuotaGroupStatus>;
}

const GROUP_LABELS: Record<GoogleQuotaGroup, { zh: string; en: string }> = {
  chirp3_hd: { zh: "免费高清（Chirp 3: HD）", en: "Free HD (Chirp 3: HD)" },
  neural2: { zh: "免费自然（Neural2）", en: "Free Natural (Neural2)" },
  wavenet_standard: {
    zh: "免费海量（WaveNet / Standard）",
    en: "Free Massive (WaveNet / Standard)",
  },
};

export function mapVoiceIdToQuotaGroup(voiceId: string): GoogleQuotaGroup {
  const bucket = getGoogleSkuBucket(voiceId);
  if (bucket === "chirp3_hd") return "chirp3_hd";
  if (bucket === "neural2") return "neural2";
  return "wavenet_standard";
}

function parseOptionalLimit(envName: string, fallback: number): number {
  const raw = process.env[envName]?.trim();
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isFinite(parsed) && parsed > 0) {
    return parsed;
  }
  return fallback;
}

function isQuotaEnforcementEnabled(): boolean {
  const raw = process.env.GOOGLE_QUOTA_ENFORCE?.trim().toLowerCase();
  return raw !== "false" && raw !== "0" && raw !== "off";
}

function getNextMonthResetIso(monthKey: string): string {
  const [yStr, mStr] = monthKey.split("-");
  const year = Number(yStr) || new Date().getUTCFullYear();
  const month = Number(mStr) || new Date().getUTCMonth() + 1;
  const nextMonthDate = new Date(Date.UTC(year, month, 1, 0, 0, 0));
  return nextMonthDate.toISOString();
}

function getAlertRecipients(): string[] {
  const raw =
    process.env.ALERT_EMAIL?.trim() ||
    process.env.ADMIN_ALERT_EMAIL?.trim() ||
    "";
  if (!raw) return [];
  return raw
    .split(/[\n,;]+/)
    .map((email) => email.trim())
    .filter((email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
}

/**
 * Computes real-time monthly Google Cloud TTS free-tier usage across all configured
 * Google Cloud projects/accounts directly from the API character ledger in D1.
 */
export async function getGoogleFreeQuotaSnapshot(): Promise<GoogleFreeQuotaSnapshot> {
  const month = getCurrentMonthKey();
  const accounts = loadGoogleAccountPool();
  const accountCount = Math.max(1, accounts.length);
  const enforced = isQuotaEnforcementEnabled();

  const perAccountChirp3 = parseOptionalLimit(
    "GOOGLE_FREE_LIMIT_CHIRP3_HD",
    DEFAULT_PER_ACCOUNT_LIMITS.chirp3_hd
  );
  const perAccountNeural2 = parseOptionalLimit(
    "GOOGLE_FREE_LIMIT_NEURAL2",
    DEFAULT_PER_ACCOUNT_LIMITS.neural2
  );
  const perAccountWaveNet = parseOptionalLimit(
    "GOOGLE_FREE_LIMIT_WAVENET",
    DEFAULT_PER_ACCOUNT_LIMITS.wavenet_standard
  );

  const limits: Record<GoogleQuotaGroup, number> = {
    chirp3_hd: perAccountChirp3 * accountCount,
    neural2: perAccountNeural2 * accountCount,
    wavenet_standard: perAccountWaveNet * accountCount,
  };

  const used: Record<GoogleQuotaGroup, number> = {
    chirp3_hd: 0,
    neural2: 0,
    wavenet_standard: 0,
  };

  const rows = await getMonthlyAccountUsageSummary(month);
  for (const row of rows) {
    if (row.provider !== "google") continue;
    if (row.bucket === "chirp3_hd") {
      used.chirp3_hd += row.chars_used;
    } else if (row.bucket === "neural2") {
      used.neural2 += row.chars_used;
    } else {
      // wavenet + standard + other share Google SKU 9D01-5995-B545
      used.wavenet_standard += row.chars_used;
    }
  }

  const buildStatus = (group: GoogleQuotaGroup): GoogleQuotaGroupStatus => {
    const usedChars = used[group];
    const limitChars = limits[group];
    const remainingChars = Math.max(0, limitChars - usedChars);
    const percentUsed =
      limitChars > 0 ? Math.min(100, Math.round((usedChars / limitChars) * 100)) : 100;
    return {
      group,
      labelZh: GROUP_LABELS[group].zh,
      labelEn: GROUP_LABELS[group].en,
      usedChars,
      limitChars,
      remainingChars,
      percentUsed,
      exhausted: usedChars >= limitChars,
    };
  };

  const groups: Record<GoogleQuotaGroup, GoogleQuotaGroupStatus> = {
    chirp3_hd: buildStatus("chirp3_hd"),
    neural2: buildStatus("neural2"),
    wavenet_standard: buildStatus("wavenet_standard"),
  };

  const allFreeExhausted =
    groups.chirp3_hd.exhausted &&
    groups.neural2.exhausted &&
    groups.wavenet_standard.exhausted;

  return {
    month,
    resetsAt: getNextMonthResetIso(month),
    enforced,
    accountCount: accounts.length,
    allFreeExhausted,
    groups,
  };
}

/**
 * Checks whether a Google TTS request can proceed within the monthly free quota.
 * Returns available alternative free groups if only one SKU is exhausted.
 */
export async function checkGoogleFreeQuotaForVoice(
  voiceId: string,
  requestedChars: number
): Promise<{
  allowed: boolean;
  groupStatus: GoogleQuotaGroupStatus;
  snapshot: GoogleFreeQuotaSnapshot;
  availableAlternativeGroups: GoogleQuotaGroup[];
}> {
  const snapshot = await getGoogleFreeQuotaSnapshot();
  const targetGroup = mapVoiceIdToQuotaGroup(voiceId);
  const groupStatus = snapshot.groups[targetGroup];

  const availableAlternativeGroups = (
    ["wavenet_standard", "neural2", "chirp3_hd"] as GoogleQuotaGroup[]
  ).filter((g) => g !== targetGroup && !snapshot.groups[g].exhausted);

  const wouldExceed =
    groupStatus.exhausted || groupStatus.usedChars + requestedChars > groupStatus.limitChars;

  if (snapshot.enforced && wouldExceed) {
    // Fire the 100% quota exhausted email alert (deduplicated once per month)
    maybeNotifyGoogleQuotaThresholds(snapshot, targetGroup, true);
    return {
      allowed: false,
      groupStatus,
      snapshot,
      availableAlternativeGroups,
    };
  }

  return {
    allowed: true,
    groupStatus,
    snapshot,
    availableAlternativeGroups,
  };
}

async function markThresholdSentOnce(
  month: string,
  group: GoogleQuotaGroup,
  threshold: number
): Promise<boolean> {
  const key = `quota:google:${month}:${group}:${threshold}`;
  if (memoryThresholdSent.has(key)) return false;

  try {
    const bindings = await getCloudflareBindings();
    const kv = bindings?.TTS_CACHE;
    if (kv) {
      const existing = await kv.get(key);
      if (existing) {
        memoryThresholdSent.add(key);
        return false;
      }
      // Keep marker for 35 days so each threshold sends at most once per calendar month
      await kv.put(key, new Date().toISOString(), { expirationTtl: 35 * 86_400 });
    }
  } catch (err) {
    console.warn("[google-quota] KV threshold dedupe warning:", err);
  }

  memoryThresholdSent.add(key);
  return true;
}

/**
 * Evaluates 80% / 95% / 100% monthly usage thresholds for a Google TTS SKU group
 * and sends a clean email notification to `ALERT_EMAIL` (at most once per threshold/month).
 */
export function maybeNotifyGoogleQuotaThresholds(
  snapshot: GoogleFreeQuotaSnapshot,
  group: GoogleQuotaGroup,
  forceExhausted = false
): void {
  const recipients = getAlertRecipients();
  if (recipients.length === 0) return;

  const status = snapshot.groups[group];
  const effectivePct = forceExhausted ? 100 : status.percentUsed;

  // Pick the highest crossed threshold
  let crossed: (typeof ALERT_THRESHOLDS)[number] | null = null;
  for (const t of ALERT_THRESHOLDS) {
    if (effectivePct >= t) crossed = t;
  }
  if (!crossed) return;

  const threshold = crossed;
  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "https://voxoratts.com"
  ).replace(/\/+$/, "");

  const task = (async () => {
    if (!(await isEmailSenderConfigured())) return;
    const shouldSend = await markThresholdSentOnce(
      snapshot.month,
      group,
      threshold
    );
    if (!shouldSend) return;

    const isExhausted = threshold >= 100;
    const badgeColor = isExhausted ? "#b91c1c" : "#b45309";
    const subject = isExhausted
      ? `[VoxoraTTS 额度熔断] Google ${status.labelZh} 本月免费额度已用完 (${snapshot.month})`
      : `[VoxoraTTS 额度预警] Google ${status.labelZh} 本月已使用 ${status.percentUsed}% (${snapshot.month})`;

    const allGroupsLines = (
      ["chirp3_hd", "neural2", "wavenet_standard"] as GoogleQuotaGroup[]
    ).map((g) => {
      const s = snapshot.groups[g];
      return `- ${s.labelZh}: ${s.usedChars.toLocaleString()} / ${s.limitChars.toLocaleString()} 字符 (${s.percentUsed}%)${s.exhausted ? " [已用完]" : ""}`;
    });

    const actionTip = isExhausted
      ? "系统已自动停止该通道的免费 Google API 调用以避免产生超额账单，并在网站端向用户提示当月免费额度已用完（下月 1 日 00:00 UTC 自动重置）。如需扩容，可在 GitHub Secrets 的 GOOGLE_TTS_API_KEYS 中追加新的 Google Cloud 项目 API Key。"
      : "当前已接近当月 Google Cloud 免费字符上限（系统按 95% 预留安全边际）。建议提前准备备用 Google Cloud 项目 Key 追加至 GOOGLE_TTS_API_KEYS，或等待到达 100% 时自动熔断。";

    const text = [
      `VoxoraTTS Google 免费额度联动通知`,
      `月份: ${snapshot.month}`,
      `触发通道: ${status.labelZh}`,
      `当前用量: ${status.usedChars.toLocaleString()} / ${status.limitChars.toLocaleString()} 字符 (${status.percentUsed}%)`,
      `剩余可用: ${status.remainingChars.toLocaleString()} 字符`,
      `当前 Google 账号池数量: ${snapshot.accountCount}`,
      "",
      `各免费通道本月汇总:`,
      ...allGroupsLines,
      "",
      `处理说明: ${actionTip}`,
      `实时监控: ${appUrl}/api/health`,
    ].join("\n");

    const rowsHtml = (
      ["chirp3_hd", "neural2", "wavenet_standard"] as GoogleQuotaGroup[]
    )
      .map((g) => {
        const s = snapshot.groups[g];
        return `
        <tr>
          <td style="padding:8px 12px;border-bottom:1px solid #e7e5e4;font-size:13px;color:#1c1917;font-weight:${g === group ? "700" : "500"};">${s.labelZh}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #e7e5e4;font-size:13px;font-family:monospace;color:#44403c;">${s.usedChars.toLocaleString()} / ${s.limitChars.toLocaleString()}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #e7e5e4;font-size:13px;font-family:monospace;font-weight:700;color:${s.exhausted ? "#b91c1c" : s.percentUsed >= 80 ? "#b45309" : "#0f766e"};">${s.percentUsed}%</td>
        </tr>`;
      })
      .join("");

    const html = `
<!DOCTYPE html>
<html lang="zh-CN">
  <body style="margin:0;padding:24px;background-color:#fafaf8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#141413;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e7e5e4;border-radius:16px;overflow:hidden;">
      <div style="background:${badgeColor};color:#ffffff;padding:18px 24px;">
        <div style="font-size:12px;opacity:0.9;letter-spacing:0.5px;">VOXORATTS FREE QUOTA GUARD</div>
        <div style="font-size:18px;font-weight:700;margin-top:4px;">${isExhausted ? "当月免费额度已用完（已自动熔断）" : `当月免费额度已使用 ${status.percentUsed}%`}</div>
      </div>
      <div style="padding:24px;">
        <p style="margin:0 0 16px;font-size:14px;color:#44403c;line-height:1.6;">
          统计周期 <strong>${snapshot.month}</strong> · 触发通道 <strong>${status.labelZh}</strong> · 已配置 Google 账号池：<strong>${snapshot.accountCount}</strong> 个。
        </p>
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;">
          <thead>
            <tr style="background:#f5f5f4;">
              <th style="padding:8px 12px;text-align:left;font-size:12px;color:#57534e;">免费通道</th>
              <th style="padding:8px 12px;text-align:left;font-size:12px;color:#57534e;">已用 / 安全上限（字符）</th>
              <th style="padding:8px 12px;text-align:left;font-size:12px;color:#57534e;">占比</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
        <div style="padding:12px 14px;background:#f0fdfa;border:1px solid #99f6e4;border-radius:10px;font-size:13px;color:#115e59;line-height:1.6;">
          <strong>自动联动说明：</strong>${actionTip}
        </div>
        <div style="margin-top:16px;font-size:12px;color:#78716c;">
          实时状态：<a href="${appUrl}/api/health" style="color:#0f766e;">${appUrl}/api/health</a> · 下次重置时间：${snapshot.resetsAt.slice(0, 10)} 00:00 UTC
        </div>
      </div>
    </div>
  </body>
</html>`.trim();

    await sendTransactionalEmail({
      to: recipients,
      subject,
      text,
      html,
    });
  })();

  void runInBackground(task);
}
