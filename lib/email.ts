import { getCloudflareBindings } from "@/lib/cloudflare";

export type EmailProviderType =
  | "cloudflare-binding"
  | "cloudflare-rest"
  | "resend"
  | "none";

export interface SendOtpEmailParams {
  to: string;
  code: string;
  expiresMinutes?: number;
}

/**
 * Resolves which transactional email provider is configured:
 * 1. Cloudflare Email Service Workers binding (`EMAIL` in wrangler.jsonc)
 *    - Requires Workers Paid ($5/mo, includes 3,000 emails/mo) to send to arbitrary recipients
 * 2. Cloudflare Email Service REST API (`CLOUDFLARE_EMAIL_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`)
 * 3. Resend HTTP API (`RESEND_API_KEY`) — $0 Free tier includes 3,000 emails/mo to arbitrary recipients
 */
export async function detectEmailProvider(): Promise<EmailProviderType> {
  const from = process.env.EMAIL_FROM?.trim();
  const bindings = await getCloudflareBindings();

  if (bindings?.EMAIL && from) {
    return "cloudflare-binding";
  }

  if (
    process.env.CLOUDFLARE_EMAIL_API_TOKEN?.trim() &&
    process.env.CLOUDFLARE_ACCOUNT_ID?.trim() &&
    from
  ) {
    return "cloudflare-rest";
  }

  if (process.env.RESEND_API_KEY?.trim()) {
    return "resend";
  }

  return "none";
}

export async function isEmailSenderConfigured(): Promise<boolean> {
  return (await detectEmailProvider()) !== "none";
}

function buildOtpEmailContent(code: string, expiresMinutes: number) {
  const subject = `[VoxoraTTS] 您的注册验证码：${code} / Your verification code`;
  const text = [
    `您的 VoxoraTTS 注册验证码为：${code}`,
    `验证码将在 ${expiresMinutes} 分钟后失效。如非本人操作，请忽略此邮件。`,
    "",
    `Your VoxoraTTS verification code is: ${code}`,
    `This code expires in ${expiresMinutes} minutes. If you did not request this, please ignore this email.`,
  ].join("\n");

  const html = `
<!DOCTYPE html>
<html lang="zh-CN">
  <body style="margin:0;padding:24px;background-color:#fafaf8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#141413;">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e7e5e4;border-radius:16px;padding:32px;">
      <div style="font-size:18px;font-weight:700;color:#115e59;">VoxoraTTS</div>
      <h1 style="margin:16px 0 8px;font-size:20px;color:#0c0a09;">邮箱注册验证码 / Email Verification</h1>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#57534e;">
        您正在注册 VoxoraTTS 账号（完成后即赠 100 限定收费积分）。请在页面中输入以下 6 位验证码：
      </p>
      <div style="margin:20px 0;padding:18px;background:#f0fdfa;border:1px solid #99f6e4;border-radius:12px;text-align:center;font-family:monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#115e59;">
        ${code}
      </div>
      <p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:#78716c;">
        验证码有效期为 ${expiresMinutes} 分钟，请勿向他人泄露。<br/>
        Your code expires in ${expiresMinutes} minutes. If you didn't request this, you can safely ignore this email.
      </p>
    </div>
  </body>
</html>`.trim();

  return { subject, text, html };
}

export interface SendTransactionalEmailParams {
  to: string | string[];
  subject: string;
  text: string;
  html: string;
}

/**
 * Dispatches a transactional email using Cloudflare Email Service
 * (Workers Binding or REST API) or Resend HTTP API.
 */
export async function sendTransactionalEmail({
  to,
  subject,
  text,
  html,
}: SendTransactionalEmailParams): Promise<{ provider: EmailProviderType }> {
  const provider = await detectEmailProvider();
  const recipients = (Array.isArray(to) ? to : [to])
    .map((addr) => addr.trim())
    .filter(Boolean);

  if (recipients.length === 0) {
    throw new Error("At least one recipient email address is required.");
  }

  const from =
    process.env.EMAIL_FROM?.trim() || "VoxoraTTS <onboarding@resend.dev>";

  if (provider === "cloudflare-binding") {
    const bindings = await getCloudflareBindings();
    if (!bindings?.EMAIL) {
      throw new Error("Cloudflare EMAIL binding is unavailable.");
    }
    await bindings.EMAIL.send({
      from,
      to: recipients.length === 1 ? recipients[0] : recipients,
      subject,
      html,
      text,
    });
    return { provider };
  }

  if (provider === "cloudflare-rest") {
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID!.trim();
    const apiToken = process.env.CLOUDFLARE_EMAIL_API_TOKEN!.trim();

    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/email/sending/send`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: recipients,
          subject,
          html,
          text,
        }),
      }
    );

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(
        `Cloudflare Email Service REST error (${res.status}): ${errBody.slice(0, 300)}`
      );
    }

    return { provider };
  }

  if (provider === "resend") {
    const apiKey = process.env.RESEND_API_KEY!.trim();
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: recipients,
        subject,
        html,
        text,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(
        `Resend email API error (${res.status}): ${errBody.slice(0, 300)}`
      );
    }

    return { provider };
  }

  throw new Error(
    "No email delivery provider configured. Configure Cloudflare Email Service (EMAIL binding / CLOUDFLARE_EMAIL_API_TOKEN + EMAIL_FROM) or RESEND_API_KEY."
  );
}

/**
 * Dispatches a 6-digit registration OTP email using Cloudflare Email Service
 * (Workers Binding or REST API) or Resend HTTP API.
 */
export async function sendVerificationCodeEmail({
  to,
  code,
  expiresMinutes = 10,
}: SendOtpEmailParams): Promise<{ provider: EmailProviderType }> {
  const { subject, text, html } = buildOtpEmailContent(code, expiresMinutes);
  return sendTransactionalEmail({ to, subject, text, html });
}
