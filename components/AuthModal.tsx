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
import type { UILocale } from "@/lib/i18n";
import { trackEvent } from "./GoogleAnalytics";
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

interface AuthModalCopy {
  registerTitle: string;
  loginTitle: string;
  registerDesc: string;
  loginDesc: string;
  tabRegister: string;
  tabLogin: string;
  staticNotice: string;
  nameLabel: string;
  namePlaceholder: string;
  emailLabel: string;
  otpLabel: string;
  otpPlaceholder: string;
  sendCode: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  submitting: string;
  registerSubmit: string;
  loginSubmit: string;
  orContinueWith: string;
  botShield: string;
  agreePrefix: string;
  termsLabel: string;
  andWord: string;
  privacyLabel: string;
  period: string;
  errInvalidEmail: string;
  errTurnstileCode: string;
  errSendCodeFailed: string;
  codeSentSuccess: string;
  codeSentStatic: string;
  errNetworkCode: string;
  errOtpRequired: string;
  errTurnstileRegister: string;
  errAuthFailed: string;
  errNetworkSubmit: string;
}

const AUTH_COPY: Record<UILocale, AuthModalCopy> = {
  zh: {
    registerTitle: "注册免费账号",
    loginTitle: "登录 VoxoraTTS",
    registerDesc:
      "注册即赠 100 限定收费积分，可立即体验 MiMo-V2.5 与 BreezeBlue v2 情感音色。",
    loginDesc: "支持邮箱密码、Google 或 GitHub 一键登录。",
    tabRegister: "邮箱注册",
    tabLogin: "邮箱登录",
    staticNotice:
      "当前为静态演示模式：提交后将模拟登录并展示 100 体验积分界面。",
    nameLabel: "昵称（可选）",
    namePlaceholder: "怎么称呼你",
    emailLabel: "邮箱地址",
    otpLabel: "邮箱验证码（6 位数字）",
    otpPlaceholder: "输入 6 位验证码",
    sendCode: "发送验证码",
    passwordLabel: "密码",
    passwordPlaceholder: "至少 8 位字符",
    submitting: "提交中...",
    registerSubmit: "注册并免费领取 100 积分",
    loginSubmit: "立即登录",
    orContinueWith: "或使用第三方账号一键登录",
    botShield: "已启用智能人机校验与防刷保护",
    agreePrefix: "注册或登录即表示同意",
    termsLabel: "《用户协议》",
    andWord: "与",
    privacyLabel: "《隐私政策》",
    period: "。",
    errInvalidEmail: "请先输入有效的邮箱地址，再获取验证码。",
    errTurnstileCode: "请先完成下方的人机安全验证，再发送验证码。",
    errSendCodeFailed: "验证码发送失败，请稍后重试。",
    codeSentSuccess: "验证码已发送至您的邮箱，10 分钟内有效，请查收（含垃圾邮件箱）。",
    codeSentStatic:
      "静态演示模式已自动填入演示验证码 123456；正式环境将向您的邮箱发送真实验证码。",
    errNetworkCode: "网络异常，验证码发送失败，请稍后重试。",
    errOtpRequired: "请输入邮箱收到的 6 位数字验证码。",
    errTurnstileRegister: "请先完成人机安全验证后再提交注册。",
    errAuthFailed: "认证失败，请检查输入信息。",
    errNetworkSubmit: "网络异常，请稍后重试。",
  },
  en: {
    registerTitle: "Create Free Account",
    loginTitle: "Sign in to VoxoraTTS",
    registerDesc:
      "Get 100 free trial credits for MiMo-V2.5 & BreezeBlue v2 voices on signup.",
    loginDesc: "Sign in with email & password, Google, or GitHub.",
    tabRegister: "Register",
    tabLogin: "Sign In",
    staticNotice:
      "Static preview mode: submitting simulates a 100-credit demo account.",
    nameLabel: "Display Name (optional)",
    namePlaceholder: "Your name",
    emailLabel: "Email Address",
    otpLabel: "Email Verification Code (6 digits)",
    otpPlaceholder: "6-digit code",
    sendCode: "Send Code",
    passwordLabel: "Password",
    passwordPlaceholder: "At least 8 characters",
    submitting: "Submitting...",
    registerSubmit: "Register & Claim 100 Credits",
    loginSubmit: "Sign In",
    orContinueWith: "or continue with",
    botShield: "Protected against automated bots & abuse",
    agreePrefix: "By continuing, you agree to our",
    termsLabel: "Terms of Service",
    andWord: "and",
    privacyLabel: "Privacy Policy",
    period: ".",
    errInvalidEmail: "Please enter a valid email address before requesting a code.",
    errTurnstileCode:
      "Please complete the human verification check before sending a code.",
    errSendCodeFailed: "Failed to send code.",
    codeSentSuccess:
      "Verification code sent! Check your inbox (and spam folder). Valid for 10 minutes.",
    codeSentStatic:
      "Static preview auto-filled demo code 123456; production sends a real verification code to your email.",
    errNetworkCode: "Network error while sending code. Please try again.",
    errOtpRequired: "Please enter the 6-digit verification code sent to your email.",
    errTurnstileRegister: "Please complete the human verification check first.",
    errAuthFailed: "Authentication failed. Please check your credentials.",
    errNetworkSubmit: "Network error. Please try again.",
  },
  ko: {
    registerTitle: "무료 계정 만들기",
    loginTitle: "VoxoraTTS 로그인",
    registerDesc:
      "가입 즉시 MiMo-V2.5 및 BreezeBlue v2 체험용 무료 크레딧 100개를 드립니다.",
    loginDesc: "이메일·비밀번호, Google 또는 GitHub로 간편하게 로그인하세요.",
    tabRegister: "이메일 가입",
    tabLogin: "로그인",
    staticNotice: "정적 미리보기 모드: 제출 시 100크레딧 데모 계정으로 체험합니다.",
    nameLabel: "닉네임 (선택)",
    namePlaceholder: "표시할 이름",
    emailLabel: "이메일 주소",
    otpLabel: "이메일 인증 코드 (6자리 숫자)",
    otpPlaceholder: "6자리 코드 입력",
    sendCode: "코드 전송",
    passwordLabel: "비밀번호",
    passwordPlaceholder: "8자 이상 입력",
    submitting: "처리 중...",
    registerSubmit: "가입하고 100크레딧 무료 받기",
    loginSubmit: "로그인",
    orContinueWith: "또는 소셜 계정으로 계속하기",
    botShield: "자동 봇 차단 및 보안 보호가 적용되어 있습니다",
    agreePrefix: "계속 진행하면 다음에 동의하게 됩니다:",
    termsLabel: "이용약관",
    andWord: "및",
    privacyLabel: "개인정보처리방침",
    period: ".",
    errInvalidEmail: "인증 코드를 받기 전에 올바른 이메일 주소를 입력해 주세요.",
    errTurnstileCode: "코드를 전송하기 전에 아래 사람 확인을 완료해 주세요.",
    errSendCodeFailed: "인증 코드 전송에 실패했습니다. 다시 시도해 주세요.",
    codeSentSuccess:
      "인증 코드를 이메일로 보냈습니다(10분간 유효). 스팸함도 확인해 주세요.",
    codeSentStatic: "데모 모드에서 코드 123456이 자동 입력되었습니다.",
    errNetworkCode: "네트워크 오류로 코드를 보내지 못했습니다.",
    errOtpRequired: "이메일로 받은 6자리 인증 코드를 입력해 주세요.",
    errTurnstileRegister: "가입 전에 아래 사람 확인을 완료해 주세요.",
    errAuthFailed: "인증에 실패했습니다. 입력 정보를 확인해 주세요.",
    errNetworkSubmit: "네트워크 오류가 발생했습니다. 다시 시도해 주세요.",
  },
  ja: {
    registerTitle: "無料アカウントを作成",
    loginTitle: "VoxoraTTS にログイン",
    registerDesc:
      "登録すると MiMo-V2.5・BreezeBlue v2 を試せる 100 無料クレジットを進呈します。",
    loginDesc: "メール・パスワード、Google、または GitHub でログインできます。",
    tabRegister: "新規登録",
    tabLogin: "ログイン",
    staticNotice: "静的プレビューモード：送信すると100クレジットのデモ口座で体験できます。",
    nameLabel: "表示名（任意）",
    namePlaceholder: "お名前",
    emailLabel: "メールアドレス",
    otpLabel: "メール認証コード（6桁の数字）",
    otpPlaceholder: "6桁のコード",
    sendCode: "コードを送信",
    passwordLabel: "パスワード",
    passwordPlaceholder: "8文字以上",
    submitting: "送信中...",
    registerSubmit: "登録して 100 クレジットを受け取る",
    loginSubmit: "ログイン",
    orContinueWith: "または外部アカウントで続行",
    botShield: "ボット対策および不正利用防止が有効です",
    agreePrefix: "続行することで、次に同意したものとみなされます：",
    termsLabel: "利用規約",
    andWord: "および",
    privacyLabel: "プライバシーポリシー",
    period: "。",
    errInvalidEmail: "認証コードを送信する前に有効なメールアドレスを入力してください。",
    errTurnstileCode: "コード送信前に下の人間確認を完了してください。",
    errSendCodeFailed: "認証コードの送信に失敗しました。",
    codeSentSuccess:
      "認証コードを送信しました（10分間有効）。迷惑メールフォルダもご確認ください。",
    codeSentStatic: "デモモードのためコード 123456 を自動入力しました。",
    errNetworkCode: "通信エラーによりコードを送信できませんでした。",
    errOtpRequired: "メールに届いた6桁の認証コードを入力してください。",
    errTurnstileRegister: "登録前に下の人間確認を完了してください。",
    errAuthFailed: "認証に失敗しました。入力内容をご確認ください。",
    errNetworkSubmit: "ネットワークエラーが発生しました。再試行してください。",
  },
  es: {
    registerTitle: "Crear cuenta gratis",
    loginTitle: "Iniciar sesión en VoxoraTTS",
    registerDesc:
      "Recibe 100 créditos de prueba gratis para MiMo-V2.5 y BreezeBlue v2 al registrarte.",
    loginDesc: "Inicia sesión con correo, Google o GitHub.",
    tabRegister: "Registrarse",
    tabLogin: "Iniciar sesión",
    staticNotice: "Modo vista previa: al enviar se simula una cuenta con 100 créditos.",
    nameLabel: "Nombre (opcional)",
    namePlaceholder: "Tu nombre",
    emailLabel: "Correo electrónico",
    otpLabel: "Código de verificación (6 dígitos)",
    otpPlaceholder: "Código de 6 dígitos",
    sendCode: "Enviar código",
    passwordLabel: "Contraseña",
    passwordPlaceholder: "Mínimo 8 caracteres",
    submitting: "Enviando...",
    registerSubmit: "Registrarse y obtener 100 créditos",
    loginSubmit: "Iniciar sesión",
    orContinueWith: "o continuar con",
    botShield: "Protegido contra bots y uso automatizado",
    agreePrefix: "Al continuar, aceptas nuestros",
    termsLabel: "Términos de servicio",
    andWord: "y",
    privacyLabel: "Política de privacidad",
    period: ".",
    errInvalidEmail: "Introduce un correo válido antes de solicitar el código.",
    errTurnstileCode: "Completa la verificación humana antes de enviar el código.",
    errSendCodeFailed: "No se pudo enviar el código.",
    codeSentSuccess: "Código enviado. Revisa tu bandeja de entrada (válido 10 min).",
    codeSentStatic: "Código de demostración 123456 rellenado automáticamente.",
    errNetworkCode: "Error de red al enviar el código.",
    errOtpRequired: "Introduce el código de 6 dígitos enviado a tu correo.",
    errTurnstileRegister: "Completa primero la verificación humana.",
    errAuthFailed: "Error de autenticación. Revisa tus datos.",
    errNetworkSubmit: "Error de red. Inténtalo de nuevo.",
  },
  fr: {
    registerTitle: "Créer un compte gratuit",
    loginTitle: "Connexion à VoxoraTTS",
    registerDesc:
      "Recevez 100 crédits d'essai gratuits pour MiMo-V2.5 et BreezeBlue v2 à l'inscription.",
    loginDesc: "Connectez-vous avec e-mail, Google ou GitHub.",
    tabRegister: "Inscription",
    tabLogin: "Connexion",
    staticNotice: "Mode aperçu statique : simule un compte démo de 100 crédits.",
    nameLabel: "Nom affiché (facultatif)",
    namePlaceholder: "Votre nom",
    emailLabel: "Adresse e-mail",
    otpLabel: "Code de vérification (6 chiffres)",
    otpPlaceholder: "Code à 6 chiffres",
    sendCode: "Envoyer le code",
    passwordLabel: "Mot de passe",
    passwordPlaceholder: "Au moins 8 caractères",
    submitting: "Envoi...",
    registerSubmit: "S'inscrire et recevoir 100 crédits",
    loginSubmit: "Se connecter",
    orContinueWith: "ou continuer avec",
    botShield: "Protégé contre les bots et les abus",
    agreePrefix: "En continuant, vous acceptez nos",
    termsLabel: "Conditions d'utilisation",
    andWord: "et",
    privacyLabel: "Politique de confidentialité",
    period: ".",
    errInvalidEmail: "Veuillez saisir une adresse e-mail valide avant d'envoyer le code.",
    errTurnstileCode: "Veuillez compléter la vérification humaine avant d'envoyer le code.",
    errSendCodeFailed: "Échec de l'envoi du code.",
    codeSentSuccess: "Code envoyé ! Vérifiez votre boîte de réception (valable 10 min).",
    codeSentStatic: "Code démo 123456 pré-rempli automatiquement.",
    errNetworkCode: "Erreur réseau lors de l'envoi du code.",
    errOtpRequired: "Veuillez saisir le code à 6 chiffres reçu par e-mail.",
    errTurnstileRegister: "Veuillez d'abord compléter la vérification humaine.",
    errAuthFailed: "Échec de l'authentification. Vérifiez vos identifiants.",
    errNetworkSubmit: "Erreur réseau. Veuillez réessayer.",
  },
  de: {
    registerTitle: "Kostenloses Konto erstellen",
    loginTitle: "Bei VoxoraTTS anmelden",
    registerDesc:
      "Erhalten Sie 100 kostenlose Test-Credits für MiMo-V2.5 & BreezeBlue v2 bei der Anmeldung.",
    loginDesc: "Mit E-Mail & Passwort, Google oder GitHub anmelden.",
    tabRegister: "Registrieren",
    tabLogin: "Anmelden",
    staticNotice: "Statischer Vorschaumodus: simuliert ein Demo-Konto mit 100 Credits.",
    nameLabel: "Anzeigename (optional)",
    namePlaceholder: "Ihr Name",
    emailLabel: "E-Mail-Adresse",
    otpLabel: "E-Mail-Bestätigungscode (6 Ziffern)",
    otpPlaceholder: "6-stelliger Code",
    sendCode: "Code senden",
    passwordLabel: "Passwort",
    passwordPlaceholder: "Mindestens 8 Zeichen",
    submitting: "Wird gesendet...",
    registerSubmit: "Registrieren & 100 Credits sichern",
    loginSubmit: "Anmelden",
    orContinueWith: "oder fortfahren mit",
    botShield: "Geschützt vor Bots und Missbrauch",
    agreePrefix: "Mit dem Fortfahren stimmen Sie unseren",
    termsLabel: "Nutzungsbedingungen",
    andWord: "und",
    privacyLabel: "Datenschutzrichtlinien",
    period: " zu.",
    errInvalidEmail: "Bitte geben Sie zuerst eine gültige E-Mail-Adresse ein.",
    errTurnstileCode: "Bitte schließen Sie zuerst die Sicherheitsprüfung ab.",
    errSendCodeFailed: "Code konnte nicht gesendet werden.",
    codeSentSuccess: "Code gesendet! Prüfen Sie Ihr Postfach (10 Min. gültig).",
    codeSentStatic: "Demo-Code 123456 wurde automatisch ausgefüllt.",
    errNetworkCode: "Netzwerkfehler beim Senden des Codes.",
    errOtpRequired: "Bitte geben Sie den 6-stelligen Bestätigungscode ein.",
    errTurnstileRegister: "Bitte schließen Sie zuerst die Sicherheitsprüfung ab.",
    errAuthFailed: "Anmeldung fehlgeschlagen. Bitte Eingaben prüfen.",
    errNetworkSubmit: "Netzwerkfehler. Bitte erneut versuchen.",
  },
};

export function AuthModal({
  open,
  mode,
  onModeChange,
  onOpenChange,
  onSuccess,
  onGoogleLogin,
  onGitHubLogin,
}: AuthModalProps) {
  const { uiLocale, hrefFor } = useLanguage();
  const copy = AUTH_COPY[uiLocale] ?? AUTH_COPY.en;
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
      setError(copy.errInvalidEmail);
      return;
    }

    if (isStaticPreview) {
      setCodeCooldown(60);
      setOtpCode("123456");
      setCodeSentNotice(copy.codeSentStatic);
      return;
    }

    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !turnstileToken) {
      setError(copy.errTurnstileCode);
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
        setError(data.error || copy.errSendCodeFailed);
        if (typeof data.retryAfter === "number" && data.retryAfter > 0) {
          setCodeCooldown(data.retryAfter);
        }
        setTurnstileResetKey((prev) => prev + 1);
        setTurnstileToken("");
        return;
      }

      setCodeCooldown(60);
      setCodeSentNotice(copy.codeSentSuccess);
      setTurnstileResetKey((prev) => prev + 1);
      setTurnstileToken("");
    } catch {
      setError(copy.errNetworkCode);
    } finally {
      setSendingCode(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isStaticPreview) {
      const now = new Date().toISOString();
      onSuccess({
        id: "demo-user",
        email: email.trim() || "demo@voxoratts.com",
        full_name: fullName.trim() || "Demo Creator",
        avatar_url: null,
        credits_balance: 100,
        tier: "free",
        stripe_customer_id: null,
        stripe_subscription_id: null,
        created_at: now,
        updated_at: now,
      });
      onOpenChange(false);
      return;
    }

    if (mode === "register") {
      if (!/^\d{6}$/.test(otpCode.trim())) {
        setError(copy.errOtpRequired);
        return;
      }
      if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !turnstileToken) {
        setError(copy.errTurnstileRegister);
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint =
        mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "register"
            ? {
                email: email.trim(),
                password,
                fullName: fullName.trim() || undefined,
                verificationCode: otpCode.trim(),
                turnstileToken: turnstileToken || undefined,
              }
            : { email: email.trim(), password }
        ),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || copy.errAuthFailed);
        if (mode === "register") {
          setTurnstileResetKey((prev) => prev + 1);
          setTurnstileToken("");
        }
        return;
      }

      if (data.profile) {
        trackEvent(mode === "register" ? "sign_up" : "login", {
          method: "email",
        });
        onSuccess(data.profile as Profile);
      }
      setPassword("");
      setOtpCode("");
      setCodeSentNotice(null);
      onOpenChange(false);
    } catch {
      setError(copy.errNetworkSubmit);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[#080f0e]/55 backdrop-blur-sm transition-opacity" />
        <Dialog.Content className="voxora-modal-in fixed left-1/2 top-1/2 z-50 max-h-[92vh] w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[#dfe3de] bg-white p-6 shadow-[0_24px_64px_-20px_rgba(8,15,14,0.45)] focus:outline-none">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <VoxoraLogoMark
                size={38}
                className="mt-0.5 rounded-[11px] shadow-[0_4px_12px_-3px_rgba(11,31,30,0.45)]"
              />
              <div>
                <Dialog.Title className="text-lg font-bold tracking-[-0.025em] text-[#0e1413]">
                  {mode === "register" ? copy.registerTitle : copy.loginTitle}
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-xs leading-relaxed text-[#5c6865]">
                  {mode === "register" ? copy.registerDesc : copy.loginDesc}
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="rounded-lg p-1.5 text-[#7a8683] transition-colors hover:bg-[#eff2ef] hover:text-[#0e1413] cursor-pointer"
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
                  {copy.tabRegister}
                </TabsTrigger>
                <TabsTrigger value="login">{copy.tabLogin}</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {isStaticPreview && (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
              {copy.staticNotice}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3">
            {mode === "register" && (
              <div>
                <label
                  htmlFor="auth-fullname"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  {copy.nameLabel}
                </label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                  <input
                    id="auth-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={copy.namePlaceholder}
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
                {copy.emailLabel}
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
                  {copy.otpLabel}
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
                      placeholder={copy.otpPlaceholder}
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
                    ) : (
                      copy.sendCode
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
                {copy.passwordLabel}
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
                    mode === "register" ? copy.passwordPlaceholder : "••••••••"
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
                  {copy.submitting}
                </>
              ) : mode === "register" ? (
                copy.registerSubmit
              ) : (
                copy.loginSubmit
              )}
            </Button>
          </form>

          <div className="my-4 flex items-center gap-3 text-[11px] text-stone-400">
            <span className="h-px flex-1 bg-stone-200" />
            <span>{copy.orContinueWith}</span>
            <span className="h-px flex-1 bg-stone-200" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => {
                trackEvent("auth_oauth_start", { method: "google", mode });
                void onGoogleLogin();
              }}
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
              onClick={() => {
                trackEvent("auth_oauth_start", { method: "github", mode });
                void onGitHubLogin();
              }}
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

          {/* No-signup fallback for visitors who want instant browser-local audio first */}
          <button
            type="button"
            onClick={() => {
              trackEvent("auth_modal_switch_local", { ui_locale: uiLocale });
              onOpenChange(false);
              if (typeof window !== "undefined") {
                window.dispatchEvent(new CustomEvent("voxora:switch-local-free"));
              }
            }}
            className="mt-3 w-full rounded-xl border border-teal-700/25 bg-teal-50/70 px-3 py-2 text-center text-[11.5px] font-medium text-teal-900 transition-colors hover:bg-teal-100/80 cursor-pointer"
          >
            {uiLocale === "zh"
              ? "先不注册？免登录试用浏览器本地离线版（Kokoro / Supertonic 3，3,000 字免费）"
              : uiLocale === "ko"
                ? "가입 없이 먼저 써보기: 브라우저 로컬 무료 TTS (Supertonic 3 / Kokoro · 3,000자)"
                : uiLocale === "ja"
                  ? "登録せずに試す：ブラウザローカル無料版（Supertonic 3 / Kokoro・3,000字）"
                  : uiLocale === "es"
                    ? "¿Probar sin registro? Usa TTS local gratis en tu navegador (3.000 caracteres)"
                    : uiLocale === "fr"
                      ? "Essayer sans compte ? TTS local gratuit dans le navigateur (3 000 car.)"
                      : uiLocale === "de"
                        ? "Ohne Konto testen? Kostenlose lokale Browser-TTS (3.000 Zeichen)"
                        : "Prefer no sign-up? Try Browser-Local Offline TTS free (Kokoro / Supertonic 3 · 3,000 chars)"}
          </button>

          <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-stone-400">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-teal-700" />
            {copy.botShield}
          </p>

          <p className="mt-2 text-center text-[11px] text-stone-400">
            {copy.agreePrefix}{" "}
            <Link
              href={hrefFor("/terms")}
              onClick={() => onOpenChange(false)}
              className="text-stone-600 underline underline-offset-2 hover:text-stone-950"
            >
              {copy.termsLabel}
            </Link>{" "}
            {copy.andWord}{" "}
            <Link
              href={hrefFor("/privacy")}
              onClick={() => onOpenChange(false)}
              className="text-stone-600 underline underline-offset-2 hover:text-stone-950"
            >
              {copy.privacyLabel}
            </Link>
            {copy.period}
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
