import { getCloudflareBindings, runInBackground } from "@/lib/cloudflare";
import { isEmailSenderConfigured, sendTransactionalEmail } from "@/lib/email";

export type AlertSeverity = "warning" | "error" | "critical";

export interface ApiErrorAlertParams {
  /** Where the error happened, e.g. "/api/tts/generate", "/api/voices/preview", "loadbalancer" */
  source: string;
  /** Upstream model/provider name, e.g. "google", "mimo", "breeze", "opensource", "system" */
  provider: string;
  /** Human-readable error message */
  error: unknown;
  severity?: AlertSeverity;
  voiceId?: string;
  accountId?: string;
  statusCode?: number;
  metadata?: Record<string, string | number | boolean | null | undefined>;
}

const DEFAULT_COOLDOWN_SECONDS = 15 * 60; // 15 minutes per provider + error category
const memoryAlertCooldown = new Map<string, number>();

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

function getCooldownSeconds(): number {
  const parsed = Number.parseInt(
    process.env.ALERT_COOLDOWN_SECONDS?.trim() || "",
    10
  );
  if (Number.isFinite(parsed) && parsed >= 60 && parsed <= 86_400) {
    return parsed;
  }
  return DEFAULT_COOLDOWN_SECONDS;
}

/**
 * Redacts API keys / tokens from error text before emailing.
 */
function redactSecrets(text: string): string {
  return text
    .replace(/\b(sk|tp|ttp|re|AIza)[A-Za-z0-9_-]{8,}\b/g, "$1-***REDACTED***")
    .replace(/Bearer\s+[A-Za-z0-9._-]{10,}/gi, "Bearer ***REDACTED***")
    .slice(0, 1200);
}

function classifyErrorCategory(message: string, statusCode?: number): string {
  const lower = message.toLowerCase();
  if (
    statusCode === 401 ||
    statusCode === 403 ||
    /invalid\s*api\s*key|unauthoriz|forbidden|permission|credential/i.test(lower)
  ) {
    return "auth";
  }
  if (
    statusCode === 429 ||
    /rate\s*limit|quota|too\s*many|concurrency|exhausted|balance|insufficient/i.test(
      lower
    )
  ) {
    return "quota_or_rate_limit";
  }
  if (
    statusCode === 503 ||
    statusCode === 504 ||
    /timeout|timed\s*out|unavailable|econn|network|fetch\s*failed/i.test(lower)
  ) {
    return "upstream_unavailable";
  }
  if (statusCode === 400 || /invalid|character|validation/i.test(lower)) {
    return "bad_request";
  }
  return `error_${statusCode ?? "unknown"}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function shouldSendAlertWithCooldown(
  dedupeKey: string,
  cooldownSeconds: number
): Promise<boolean> {
  const now = Date.now();
  const memUntil = memoryAlertCooldown.get(dedupeKey) ?? 0;
  if (memUntil > now) {
    return false;
  }

  const kvKey = `alert:cd:${dedupeKey}`;
  try {
    const bindings = await getCloudflareBindings();
    const kv = bindings?.TTS_CACHE;
    if (kv) {
      const existing = await kv.get(kvKey);
      if (existing) {
        memoryAlertCooldown.set(dedupeKey, now + cooldownSeconds * 1000);
        return false;
      }
      await kv.put(kvKey, String(now), {
        expirationTtl: Math.max(60, cooldownSeconds),
      });
    }
  } catch (err) {
    console.warn("[alerts] KV cooldown check failed, using memory fallback:", err);
  }

  memoryAlertCooldown.set(dedupeKey, now + cooldownSeconds * 1000);
  return true;
}

function buildAlertEmail(params: {
  source: string;
  provider: string;
  severity: AlertSeverity;
  category: string;
  message: string;
  voiceId?: string;
  accountId?: string;
  statusCode?: number;
  metadata?: Record<string, string | number | boolean | null | undefined>;
  cooldownSeconds: number;
}) {
  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "https://voxoratts.com"
  ).replace(/\/+$/, "");
  const now = new Date();
  const utcTime = now.toISOString();
  const bjTime = new Date(now.getTime() + 8 * 3600_000)
    .toISOString()
    .replace("T", " ")
    .slice(0, 19);

  const severityLabel =
    params.severity === "critical"
      ? "CRITICAL 严重告警"
      : params.severity === "warning"
        ? "WARNING 预警"
        : "ERROR 接口异常";

  const badgeColor =
    params.severity === "critical"
      ? "#b91c1c"
      : params.severity === "warning"
        ? "#b45309"
        : "#dc2626";

  const subject = `[VoxoraTTS 告警] ${params.provider.toUpperCase()} API 异常 (${params.category}) - ${params.source}`;

  const rows: Array<[string, string]> = [
    ["告警级别 / Severity", severityLabel],
    ["模型引擎 / Provider", params.provider],
    ["异常分类 / Category", params.category],
    ["触发位置 / Source", params.source],
    ...(params.voiceId ? [["音色 ID / Voice", params.voiceId] as [string, string]] : []),
    ...(params.accountId
      ? [["密钥槽位 / Account", params.accountId] as [string, string]]
      : []),
    ...(params.statusCode
      ? [["状态码 / HTTP Status", String(params.statusCode)] as [string, string]]
      : []),
    ["北京时间 (UTC+8)", bjTime],
    ["UTC 时间", utcTime],
  ];

  if (params.metadata) {
    for (const [k, v] of Object.entries(params.metadata)) {
      if (v !== undefined && v !== null && String(v).trim() !== "") {
        rows.push([k, redactSecrets(String(v))]);
      }
    }
  }

  const hint =
    params.category === "auth"
      ? "建议检查 GitHub Secrets 中对应模型的 API Key 是否有效、未过期或未误粘贴空格。"
      : params.category === "quota_or_rate_limit"
        ? "建议检查对应模型控制台余额、并发配额，或在 GitHub Secrets 中追加多把备用 Key 启用负载均衡。"
        : "建议查看对应模型服务商状态页，或访问站点的 /api/health 接口确认运行状态。";

  const text = [
    `VoxoraTTS API 异常告警`,
    ...rows.map(([k, v]) => `- ${k}: ${v}`),
    "",
    `错误详情 / Error Detail:`,
    params.message,
    "",
    `排查建议: ${hint}`,
    `健康检查: ${appUrl}/api/health`,
    `（同类异常 ${Math.round(params.cooldownSeconds / 60)} 分钟内仅发送一次，避免刷屏。）`,
  ].join("\n");

  const tableRowsHtml = rows
    .map(
      ([k, v]) => `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #e7e5e4;color:#57534e;font-size:13px;white-space:nowrap;vertical-align:top;">${escapeHtml(k)}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e7e5e4;color:#1c1917;font-size:13px;font-weight:500;word-break:break-all;">${escapeHtml(v)}</td>
      </tr>`
    )
    .join("");

  const html = `
<!DOCTYPE html>
<html lang="zh-CN">
  <body style="margin:0;padding:24px;background-color:#fafaf8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#141413;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e7e5e4;border-radius:16px;overflow:hidden;">
      <div style="background:${badgeColor};color:#ffffff;padding:18px 24px;">
        <div style="font-size:12px;opacity:0.9;letter-spacing:0.5px;">VOXORATTS API MONITOR</div>
        <div style="font-size:18px;font-weight:700;margin-top:4px;">${escapeHtml(severityLabel)} · ${escapeHtml(params.provider.toUpperCase())}</div>
      </div>
      <div style="padding:24px;">
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;">
          ${tableRowsHtml}
        </table>
        <div style="font-size:13px;font-weight:600;color:#1c1917;margin-bottom:6px;">错误详情 / Error Message</div>
        <pre style="margin:0 0 18px;padding:14px;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;line-height:1.5;color:#991b1b;white-space:pre-wrap;word-break:break-word;">${escapeHtml(params.message)}</pre>
        <div style="padding:12px 14px;background:#f0fdfa;border:1px solid #99f6e4;border-radius:10px;font-size:13px;color:#115e59;line-height:1.6;">
          <strong>排查建议：</strong>${escapeHtml(hint)}
        </div>
        <div style="margin-top:18px;font-size:12px;color:#78716c;line-height:1.6;">
          站点地址：<a href="${escapeHtml(appUrl)}" style="color:#0f766e;">${escapeHtml(appUrl)}</a> ·
          健康检查：<a href="${escapeHtml(appUrl)}/api/health" style="color:#0f766e;">/api/health</a><br/>
          防刷屏保护：同一模型同类型异常每 ${Math.round(params.cooldownSeconds / 60)} 分钟最多提醒 1 次。
        </div>
      </div>
    </div>
  </body>
</html>`.trim();

  return { subject, text, html };
}

/**
 * Sends a deduplicated, non-blocking email alert to `ALERT_EMAIL` when an upstream
 * TTS API call or backend service fails. Never throws or blocks user responses.
 */
export function notifyApiError(params: ApiErrorAlertParams): void {
  const recipients = getAlertRecipients();
  if (recipients.length === 0) {
    return;
  }

  const rawMessage =
    params.error instanceof Error
      ? params.error.message
      : typeof params.error === "string"
        ? params.error
        : String(params.error);

  const safeMessage = redactSecrets(rawMessage || "Unknown API error");
  const severity: AlertSeverity = params.severity ?? "error";
  const category = classifyErrorCategory(safeMessage, params.statusCode);
  const cooldownSeconds = getCooldownSeconds();
  const dedupeKey = `${params.provider}:${params.source}:${category}`;

  const task = (async () => {
    if (!(await isEmailSenderConfigured())) {
      return;
    }

    const allowed = await shouldSendAlertWithCooldown(
      dedupeKey,
      cooldownSeconds
    );
    if (!allowed) {
      return;
    }

    const email = buildAlertEmail({
      source: params.source,
      provider: params.provider,
      severity,
      category,
      message: safeMessage,
      voiceId: params.voiceId,
      accountId: params.accountId,
      statusCode: params.statusCode,
      metadata: params.metadata,
      cooldownSeconds,
    });

    await sendTransactionalEmail({
      to: recipients,
      subject: email.subject,
      text: email.text,
      html: email.html,
    });
  })();

  void runInBackground(task);
}
