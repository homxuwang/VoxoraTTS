"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertCircle,
  CheckCircle2,
  Gift,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User as UserIcon,
  X,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { TurnstileWidget } from "./TurnstileWidget";
import { VoxoraLogoMark } from "./VoxoraLogo";
import { Button } from "./ui/button";
import { Tabs, TabsList, TabsTrigger } from "./ui/tabs";
import type { Profile } from "@/types/database";

interface AuthModalProps {
  open: boolean;
  mode: "login" | "register";
  onModeChange: (mode: "login" | "register") => void;
  onOpenChange: (open: boolean) => void;
  onSuccess: (profile: Profile) => void;
  onGoogleLogin: () => Promise<void>;
  onGitHubLogin: () => Promise<void>;
}

export function AuthModal({
  open,
  mode,
  onModeChange,
  onOpenChange,
  onSuccess,
  onGoogleLogin,
  onGitHubLogin,
}: AuthModalProps) {
  const { locale } = useLanguage();
  const isZh = locale === "zh";
  const isStaticPreview = process.env.NEXT_PUBLIC_STATIC_PREVIEW === "true";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [sendingCode, setSendingCode] = useState(false);
  const [codeCooldown, setCodeCooldown] = useState(0);
  const [codeSentNotice, setCodeSentNotice] = useState<string | null>(null);

  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (codeCooldown <= 0) return;
    const timer = setInterval(() => {
      setCodeCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [codeCooldown]);

  const handleSendCode = async () => {
    setError(null);
    setCodeSentNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(
        isZh
          ? "请先输入有效的邮箱地址，再获取验证码。"
          : "Please enter a valid email address before requesting a code."
      );
      return;
    }

    if (isStaticPreview) {
      setCodeCooldown(60);
      setOtpCode("123456");
      setCodeSentNotice(
        isZh
          ? "静态演示模式已自动填入演示验证码 123456；正式环境将由 Cloudflare / Resend 发信。"
          : "Static preview auto-filled demo code 123456; production sends real emails via Cloudflare / Resend."
      );
      return;
    }

    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !turnstileToken) {
      setError(
        isZh
          ? "请先完成下方的 Cloudflare Turnstile 人机验证，再发送验证码。"
          : "Please complete the Cloudflare Turnstile check before sending a code."
      );
      return;
    }

    setSendingCode(true);
    try {
      const res = await fetch("/api/auth/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmedEmail,
          turnstileToken,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(
          data.error ||
            (isZh ? "验证码发送失败，请稍后重试。" : "Failed to send code.")
        );
        if (typeof data.retryAfter === "number" && data.retryAfter > 0) {
          setCodeCooldown(data.retryAfter);
        }
        setTurnstileResetKey((k) => k + 1);
        return;
      }

      setCodeCooldown(typeof data.cooldownSeconds === "number" ? data.cooldownSeconds : 60);
      setCodeSentNotice(
        isZh
          ? "6 位验证码已发送至您的邮箱（10 分钟内有效，请留意垃圾箱）。"
          : "A 6-digit verification code has been sent to your email (valid for 10 min)."
      );
      // Reset Turnstile so a fresh token is minted for the final registration submit
      setTurnstileResetKey((k) => k + 1);
    } catch {
      setError(
        isZh ? "网络错误，无法发送验证码。" : "Network error while sending code."
      );
    } finally {
      setSendingCode(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isStaticPreview) {
      const cleanEmail = email.trim() || "demo@voxoratts.dev";
      onSuccess({
        id: "preview-user",
        email: cleanEmail,
        full_name: fullName.trim() || cleanEmail.split("@")[0],
        avatar_url: null,
        credits_balance: 100,
        tier: "free",
        stripe_customer_id: null,
        stripe_subscription_id: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      onOpenChange(false);
      return;
    }

    if (
      mode === "register" &&
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY &&
      !turnstileToken
    ) {
      setError(
        isZh
          ? "请先完成下方的 Cloudflare Turnstile 人机验证。"
          : "Please complete the Cloudflare Turnstile verification first."
      );
      return;
    }

    setSubmitting(true);
    try {
      const endpoint =
        mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const trimmedCode = otpCode.trim();
      const payload =
        mode === "register"
          ? {
              email,
              password,
              fullName,
              code: trimmedCode || undefined,
              turnstileToken,
            }
          : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error ||
            (isZh ? "操作失败，请检查输入信息。" : "Authentication failed.")
        );
        if (mode === "register") {
          setTurnstileResetKey((k) => k + 1);
        }
        return;
      }

      if (data.profile) {
        onSuccess(data.profile as Profile);
        onOpenChange(false);
        setPassword("");
        setOtpCode("");
        setCodeSentNotice(null);
      }
    } catch {
      setError(
        isZh ? "网络错误，请稍后重试。" : "Network error. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-stone-950/45 backdrop-blur-xs" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[92vh] w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-stone-200 bg-white p-6 shadow-xl focus:outline-none">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <VoxoraLogoMark size={36} className="mt-0.5 rounded-[10px] shadow-xs" />
              <div>
                <Dialog.Title className="text-lg font-bold tracking-tight text-stone-950">
                  {mode === "register"
                    ? isZh
                      ? "注册免费账号"
                      : "Create Free Account"
                    : isZh
                      ? "登录 VoxoraTTS"
                      : "Sign in to VoxoraTTS"}
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-xs text-stone-500">
                  {mode === "register"
                    ? isZh
                      ? "注册即赠 100 限定收费积分，可立即体验 MiMo-V2.5 与 BreezeBlue v2 情感音色。"
                      : "Get 100 free trial credits for MiMo-V2.5 & BreezeBlue v2 voices on signup."
                    : isZh
                      ? "支持邮箱密码、Google 或 GitHub 一键登录。"
                      : "Sign in with email & password, Google, or GitHub."}
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="mt-4">
            <Tabs
              value={mode}
              onValueChange={(v) => {
                onModeChange(v === "register" ? "register" : "login");
                setError(null);
                setCodeSentNotice(null);
              }}
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="register">
                  <Gift className="h-3.5 w-3.5 text-teal-700" />
                  {isZh ? "邮箱注册" : "Register"}
                </TabsTrigger>
                <TabsTrigger value="login">
                  {isZh ? "邮箱登录" : "Sign In"}
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {isStaticPreview && (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
              {isZh
                ? "当前为 GitHub Pages 静态演示：提交后将模拟登录并展示 100 体验积分界面；正式注册数据写入 Cloudflare D1。"
                : "GitHub Pages static preview: submitting simulates a 100-credit demo account; production writes to Cloudflare D1."}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3">
            {mode === "register" && (
              <div>
                <label
                  htmlFor="auth-fullname"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  {isZh ? "昵称（可选）" : "Display Name (optional)"}
                </label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                  <input
                    id="auth-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={isZh ? "怎么称呼你" : "Your name"}
                    maxLength={64}
                    className="w-full rounded-lg border border-stone-200 bg-stone-50/70 py-2 pl-9 pr-3 text-sm text-stone-900 focus:border-teal-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1 block text-xs font-medium text-stone-700"
              >
                {isZh ? "邮箱地址" : "Email Address"}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-stone-200 bg-stone-50/70 py-2 pl-9 pr-3 text-sm text-stone-900 focus:border-teal-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                />
              </div>
            </div>

            {mode === "register" && (
              <div>
                <label
                  htmlFor="auth-otp"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  {isZh ? "邮箱验证码（6 位数字）" : "Email Verification Code (6 digits)"}
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                    <input
                      id="auth-otp"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) =>
                        setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      placeholder={isZh ? "输入 6 位验证码" : "6-digit code"}
                      className="w-full rounded-lg border border-stone-200 bg-stone-50/70 py-2 pl-9 pr-3 font-mono text-sm tracking-widest text-stone-900 focus:border-teal-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="default"
                    disabled={sendingCode || codeCooldown > 0}
                    onClick={() => void handleSendCode()}
                    className="shrink-0 text-xs"
                  >
                    {sendingCode ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : codeCooldown > 0 ? (
                      `${codeCooldown}s`
                    ) : isZh ? (
                      "发送验证码"
                    ) : (
                      "Send Code"
                    )}
                  </Button>
                </div>
                {codeSentNotice && (
                  <p className="mt-1.5 flex items-start gap-1.5 text-[11px] text-teal-800">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" />
                    <span>{codeSentNotice}</span>
                  </p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1 block text-xs font-medium text-stone-700"
              >
                {isZh ? "密码" : "Password"}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={mode === "register" ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === "register"
                      ? isZh
                        ? "至少 8 位字符"
                        : "At least 8 characters"
                      : "••••••••"
                  }
                  className="w-full rounded-lg border border-stone-200 bg-stone-50/70 py-2 pl-9 pr-3 text-sm text-stone-900 focus:border-teal-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                />
              </div>
            </div>

            {/* Cloudflare Turnstile Anti-Bot Protection on Registration & OTP */}
            {mode === "register" && (
              <div className="pt-1">
                <TurnstileWidget
                  onVerify={(token) => setTurnstileToken(token)}
                  onExpire={() => setTurnstileToken("")}
                  resetKey={turnstileResetKey}
                />
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              variant="default"
              disabled={submitting}
              className="w-full"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {isZh ? "提交中..." : "Submitting..."}
                </>
              ) : mode === "register" ? (
                isZh
                  ? "注册并免费领取 100 积分"
                  : "Register & Claim 100 Credits"
              ) : isZh ? (
                "立即登录"
              ) : (
                "Sign In"
              )}
            </Button>
          </form>

          <div className="my-4 flex items-center gap-3 text-[11px] text-stone-400">
            <span className="h-px flex-1 bg-stone-200" />
            <span>{isZh ? "或使用第三方账号一键登录" : "or continue with"}</span>
            <span className="h-px flex-1 bg-stone-200" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => void onGoogleLogin()}
              className="w-full gap-2 text-xs"
            >
              <svg
                className="h-4 w-4 shrink-0"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.11A12 12 0 0 0 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.6H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.4l3.99-3.11z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.6l3.99 3.11c.95-2.85 3.6-4.96 6.72-4.96z"
                />
              </svg>
              Google
            </Button>

            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => void onGitHubLogin()}
              className="w-full gap-2 text-xs"
            >
              <svg
                className="h-4 w-4 shrink-0 fill-current"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14 0 1.54-.01 2.79-.01 3.17 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
              </svg>
              GitHub
            </Button>
          </div>

          <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-stone-400">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-700 shrink-0" />
            {isZh
              ? "由 Cloudflare Turnstile 提供反机器注册与防刷保护"
              : "Protected against bots & abuse by Cloudflare Turnstile"}
          </p>

          <p className="mt-2 text-center text-[11px] text-stone-400">
            {isZh ? "注册或登录即表示同意" : "By continuing, you agree to our"}{" "}
            <Link
              href="/terms"
              onClick={() => onOpenChange(false)}
              className="text-stone-600 underline underline-offset-2 hover:text-stone-950"
            >
              {isZh ? "《用户协议》" : "Terms of Service"}
            </Link>{" "}
            {isZh ? "与" : "and"}{" "}
            <Link
              href="/privacy"
              onClick={() => onOpenChange(false)}
              className="text-stone-600 underline underline-offset-2 hover:text-stone-950"
            >
              {isZh ? "《隐私政策》" : "Privacy Policy"}
            </Link>
            {isZh ? "。" : "."}
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
