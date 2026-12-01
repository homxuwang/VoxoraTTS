"use client";

import { useState } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertCircle,
  Gift,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User as UserIcon,
  X,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { TurnstileWidget } from "./TurnstileWidget";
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
}

export function AuthModal({
  open,
  mode,
  onModeChange,
  onOpenChange,
  onSuccess,
  onGoogleLogin,
}: AuthModalProps) {
  const { locale } = useLanguage();
  const isZh = locale === "zh";
  const isStaticPreview = process.env.NEXT_PUBLIC_STATIC_PREVIEW === "true";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isStaticPreview) {
      // Interactive demo login in GitHub Pages static preview so visitors can test logged-in UX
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
      const payload =
        mode === "register"
          ? { email, password, fullName, turnstileToken }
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
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-stone-200 bg-white p-6 shadow-xl focus:outline-none">
          <div className="flex items-start justify-between gap-3">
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
                    ? "注册即赠 100 限定收费积分，可立即体验 BreezeBlue v2 情感音色。"
                    : "Get 100 free limited trial credits for BreezeBlue v2 voices on signup."
                  : isZh
                    ? "使用邮箱密码或 Google 账号登录查看积分与历史记录。"
                    : "Sign in with email & password or Google to access your credits and history."}
              </Dialog.Description>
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
              }}
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="register">
                  <Gift className="h-3.5 w-3.5 text-teal-700" />
                  {isZh ? "免费注册" : "Register"}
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

            {/* Cloudflare Turnstile Anti-Bot Protection on Registration */}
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
            <span>{isZh ? "或使用第三方账号" : "or continue with"}</span>
            <span className="h-px flex-1 bg-stone-200" />
          </div>

          <Button
            type="button"
            variant="outline"
            size="default"
            onClick={() => void onGoogleLogin()}
            className="w-full"
          >
            {isZh ? "使用 Google 账号一键登录" : "Continue with Google"}
          </Button>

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
