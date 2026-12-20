"use client";

import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  CheckCircle2,
  Loader2,
  MessageSquareHeart,
  Star,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import {
  FEEDBACK_NEED_OPTIONS,
  getFeedbackNeedLabelForLocale,
} from "@/lib/feedback";
import type { UILocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { trackEvent } from "./GoogleAnalytics";
import { useLanguage } from "./LanguageProvider";
import { Button } from "./ui/button";

export interface FeedbackContextInfo {
  provider: string;
  voiceId: string;
  voiceName: string;
  charCount: number;
  isBrowserLocal: boolean;
}

interface UsabilityFeedbackModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  context: FeedbackContextInfo | null;
  defaultEmail?: string | null;
  onSubmitted?: () => void;
  onDismissForever?: () => void;
}

interface FeedbackModalCopy {
  thanksTitle: string;
  thanksDesc: string;
  title: string;
  desc: string;
  browserLocalTag: string;
  charsUnit: string;
  step1Label: string;
  ratingLabels: readonly [string, string, string, string, string, string];
  step2Label: string;
  smoothYes: string;
  smoothNo: string;
  step3Label: string;
  step4Label: string;
  commentPlaceholder: string;
  emailLabel: string;
  invalidEmail: string;
  submitFailed: string;
  networkError: string;
  maybeLater: string;
  dontAskAgain: string;
  submitting: string;
  submitBtn: string;
}

const MODAL_COPY: Record<UILocale, FeedbackModalCopy> = {
  zh: {
    thanksTitle: "感谢你的宝贵反馈！",
    thanksDesc: "我们会认真查看每一条需求，并优先迭代大家最关注的功能与音色。",
    title: "刚生成的语音好用吗？告诉我们你的需求",
    desc: "只需 15 秒：帮助我们改进音质、稳定性，并决定下一个上线的新功能。",
    browserLocalTag: "浏览器本地 ONNX",
    charsUnit: "字",
    step1Label: "1. 整体体验评分",
    ratingLabels: ["", "很差", "需改进", "一般", "好用", "非常满意"],
    step2Label: "2. 生成与播放是否顺畅？",
    smoothYes: "顺畅可用",
    smoothNo: "遇到问题",
    step3Label: "3. 你最希望增加或改进哪些方面？（可多选）",
    step4Label: "4. 具体需求、使用场景或遇到的问题（选填）",
    commentPlaceholder:
      "例如：想要某某语言的更自然音色、希望支持 SRT 字幕导出、或反馈刚才合成哪里不够自然...",
    emailLabel: "联系邮箱（选填，新功能上线时可通知你）",
    invalidEmail: "请输入有效的邮箱地址，或留空不填。",
    submitFailed: "提交失败，请稍后重试。",
    networkError: "网络错误，请稍后重试。",
    maybeLater: "稍后再说",
    dontAskAgain: "不再自动弹出",
    submitting: "提交中...",
    submitBtn: "提交反馈",
  },
  en: {
    thanksTitle: "Thank you for your feedback!",
    thanksDesc:
      "We read every submission and prioritize the features and voices you ask for most.",
    title: "How was your generated voice? Share your needs",
    desc: "Takes 15 seconds — help us improve quality and prioritize what we build next.",
    browserLocalTag: "Browser Local ONNX",
    charsUnit: "chars",
    step1Label: "1. Overall experience",
    ratingLabels: ["", "Poor", "Needs work", "Okay", "Good", "Love it"],
    step2Label: "2. Did playback work smoothly?",
    smoothYes: "Yes",
    smoothNo: "Had issues",
    step3Label: "3. What features or improvements do you need most?",
    step4Label: "4. Specific use case, issue, or feature request (optional)",
    commentPlaceholder:
      "e.g., Specific language/accent needed, SRT batch export, or anything that felt off...",
    emailLabel:
      "Email (optional — so we can notify you when requested features ship)",
    invalidEmail: "Please enter a valid email address or leave it blank.",
    submitFailed: "Submission failed. Please retry.",
    networkError: "Network error. Please try again.",
    maybeLater: "Maybe later",
    dontAskAgain: "Don't ask again",
    submitting: "Submitting...",
    submitBtn: "Submit Feedback",
  },
  ko: {
    thanksTitle: "소중한 피드백 감사합니다!",
    thanksDesc:
      "모든 의견을 꼼꼼히 확인하고 가장 요청이 많은 기능과 음성을 우선 업데이트하겠습니다.",
    title: "방금 생성한 음성은 어떠셨나요? 필요한 기능을 알려주세요",
    desc: "15초면 충분합니다 — 음질·안정성 개선과 다음 업데이트 기능 선정에 큰 도움이 됩니다.",
    browserLocalTag: "브라우저 로컬 ONNX",
    charsUnit: "자",
    step1Label: "1. 전반적인 만족도",
    ratingLabels: ["", "별로예요", "아쉬워요", "보통", "좋아요", "매우 만족"],
    step2Label: "2. 생성과 재생이 원활했나요?",
    smoothYes: "원활해요",
    smoothNo: "문제가 있었어요",
    step3Label: "3. 어떤 기능이나 개선이 가장 필요하신가요? (복수 선택)",
    step4Label: "4. 구체적인 사용 목적, 오류 또는 요청 사항 (선택)",
    commentPlaceholder:
      "예: 원하는 언어·목소리 스타일, SRT 자막 일괄 내보내기, 방금 생성에서 어색했던 부분 등...",
    emailLabel: "이메일 (선택 — 요청하신 기능이 출시되면 알려드립니다)",
    invalidEmail: "올바른 이메일 주소를 입력하거나 비워 두세요.",
    submitFailed: "제출에 실패했습니다. 잠시 후 다시 시도해 주세요.",
    networkError: "네트워크 오류가 발생했습니다. 다시 시도해 주세요.",
    maybeLater: "나중에 하기",
    dontAskAgain: "다시 표시 안 함",
    submitting: "제출 중...",
    submitBtn: "피드백 제출",
  },
  ja: {
    thanksTitle: "貴重なフィードバックをありがとうございます！",
    thanksDesc:
      "すべてのご意見を確認し、ご要望の多い機能や音声を優先的に改善します。",
    title: "生成された音声はいかがでしたか？ご要望をお聞かせください",
    desc: "約15秒で完了 — 音質や安定性の向上、次の新機能開発の参考にします。",
    browserLocalTag: "ブラウザローカル ONNX",
    charsUnit: "文字",
    step1Label: "1. 全体的な満足度",
    ratingLabels: ["", "不満", "やや不満", "普通", "良い", "大満足"],
    step2Label: "2. 生成と再生はスムーズでしたか？",
    smoothYes: "問題なし",
    smoothNo: "不具合あり",
    step3Label: "3. 今後追加・改善してほしい点は？（複数選択可）",
    step4Label: "4. 具体的な用途・不具合・ご要望（任意）",
    commentPlaceholder:
      "例：欲しい声質や言語、SRT字幕出力、発音で気になった箇所など...",
    emailLabel: "メールアドレス（任意・ご要望機能のリリース通知用）",
    invalidEmail: "有効なメールアドレスを入力するか、空欄にしてください。",
    submitFailed: "送信に失敗しました。しばらくして再試行してください。",
    networkError: "ネットワークエラーが発生しました。再試行してください。",
    maybeLater: "あとで",
    dontAskAgain: "今後表示しない",
    submitting: "送信中...",
    submitBtn: "フィードバックを送信",
  },
  es: {
    thanksTitle: "¡Gracias por tus comentarios!",
    thanksDesc:
      "Leemos cada sugerencia para priorizar las voces y funciones que más necesitas.",
    title: "¿Qué te pareció la voz generada? Cuéntanos qué necesitas",
    desc: "Solo toma 15 segundos — ayúdanos a mejorar la calidad y decidir qué lanzar después.",
    browserLocalTag: "ONNX local en navegador",
    charsUnit: "caracteres",
    step1Label: "1. Experiencia general",
    ratingLabels: ["", "Mala", "Mejorable", "Normal", "Buena", "Excelente"],
    step2Label: "2. ¿Funcionó bien la reproducción?",
    smoothYes: "Sí, muy bien",
    smoothNo: "Tuve problemas",
    step3Label: "3. ¿Qué funciones o mejoras necesitas más?",
    step4Label: "4. Caso de uso, problema o sugerencia (opcional)",
    commentPlaceholder:
      "Ej.: idioma o acento deseado, exportación SRT por lotes o algún fallo...",
    emailLabel: "Correo electrónico (opcional, para avisarte de novedades)",
    invalidEmail: "Introduce un correo válido o déjalo en blanco.",
    submitFailed: "Error al enviar. Inténtalo de nuevo.",
    networkError: "Error de red. Vuelve a intentarlo.",
    maybeLater: "Más tarde",
    dontAskAgain: "No volver a mostrar",
    submitting: "Enviando...",
    submitBtn: "Enviar opinión",
  },
  fr: {
    thanksTitle: "Merci pour votre retour !",
    thanksDesc:
      "Nous lisons chaque message afin de prioriser les voix et fonctionnalités demandées.",
    title: "Comment trouvez-vous cette voix ? Partagez vos besoins",
    desc: "15 secondes suffisent — aidez-nous à améliorer la qualité et les prochaines fonctions.",
    browserLocalTag: "ONNX local navigateur",
    charsUnit: "caractères",
    step1Label: "1. Note globale",
    ratingLabels: ["", "Mauvais", "À améliorer", "Correct", "Bien", "Excellent"],
    step2Label: "2. La lecture a-t-elle bien fonctionné ?",
    smoothYes: "Oui",
    smoothNo: "Problème",
    step3Label: "3. Quelles améliorations ou fonctions souhaitez-vous ?",
    step4Label: "4. Usage, problème ou suggestion (facultatif)",
    commentPlaceholder:
      "Ex. : langue ou accent souhaité, export SRT, ou détail à améliorer...",
    emailLabel: "E-mail (facultatif — pour être prévenu des nouveautés)",
    invalidEmail: "Veuillez saisir une adresse e-mail valide ou laisser vide.",
    submitFailed: "Échec de l'envoi. Veuillez réessayer.",
    networkError: "Erreur réseau. Veuillez réessayer.",
    maybeLater: "Plus tard",
    dontAskAgain: "Ne plus afficher",
    submitting: "Envoi...",
    submitBtn: "Envoyer",
  },
  de: {
    thanksTitle: "Vielen Dank für Ihr Feedback!",
    thanksDesc:
      "Wir lesen jede Rückmeldung und priorisieren die meistgewünschten Stimmen & Funktionen.",
    title: "Wie klang die generierte Stimme? Teilen Sie Ihre Wünsche",
    desc: "Dauert nur 15 Sekunden — helfen Sie uns, Qualität und nächste Features zu verbessern.",
    browserLocalTag: "Browser-lokales ONNX",
    charsUnit: "Zeichen",
    step1Label: "1. Gesamtbewertung",
    ratingLabels: ["", "Schlecht", "Ausbaufähig", "Okay", "Gut", "Sehr gut"],
    step2Label: "2. Lief die Wiedergabe reibungslos?",
    smoothYes: "Ja",
    smoothNo: "Gab Probleme",
    step3Label: "3. Welche Funktionen oder Verbesserungen brauchen Sie?",
    step4Label: "4. Anwendungsfall, Problem oder Wunsch (optional)",
    commentPlaceholder:
      "z. B. gewünschte Sprache/Stimme, SRT-Batch-Export oder ein Problem...",
    emailLabel: "E-Mail (optional — für Benachrichtigungen zu neuen Features)",
    invalidEmail: "Bitte eine gültige E-Mail eingeben oder leer lassen.",
    submitFailed: "Übermittlung fehlgeschlagen. Bitte erneut versuchen.",
    networkError: "Netzwerkfehler. Bitte erneut versuchen.",
    maybeLater: "Später",
    dontAskAgain: "Nicht mehr anzeigen",
    submitting: "Wird gesendet...",
    submitBtn: "Feedback senden",
  },
};

export function UsabilityFeedbackModal({
  open,
  onOpenChange,
  context,
  defaultEmail,
  onSubmitted,
  onDismissForever,
}: UsabilityFeedbackModalProps) {
  const { locale, uiLocale } = useLanguage();
  const copy = MODAL_COPY[uiLocale] ?? MODAL_COPY.en;
  const isStaticPreview = process.env.NEXT_PUBLIC_STATIC_PREVIEW === "true";

  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [workedWell, setWorkedWell] = useState<boolean>(true);
  const [selectedNeeds, setSelectedNeeds] = useState<string[]>([]);
  const [comment, setComment] = useState<string>("");
  const [contactEmail, setContactEmail] = useState<string>(defaultEmail ?? "");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (defaultEmail && !contactEmail) {
      setContactEmail(defaultEmail);
    }
  }, [defaultEmail, contactEmail]);

  useEffect(() => {
    if (open) {
      setError(null);
    }
  }, [open]);

  const toggleNeed = (id: string) => {
    setSelectedNeeds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = contactEmail.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(copy.invalidEmail);
      return;
    }

    setSubmitting(true);
    try {
      if (!isStaticPreview) {
        const res = await fetch("/api/feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rating,
            workedWell,
            needs: selectedNeeds,
            comment: comment.trim(),
            contactEmail: trimmedEmail,
            provider: context?.provider,
            voiceId: context?.voiceId,
            voiceName: context?.voiceName,
            charCount: context?.charCount ?? 0,
            isBrowserLocal: context?.isBrowserLocal ?? false,
            locale,
            pagePath:
              typeof window !== "undefined" ? window.location.pathname : "/",
          }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || copy.submitFailed);
        }
      }

      trackEvent("feedback_submit", {
        rating,
        worked_well: workedWell,
        needs_count: selectedNeeds.length,
        provider: context?.provider ?? "unknown",
        is_local: Boolean(context?.isBrowserLocal),
      });
      setSubmitted(true);
      onSubmitted?.();
      setTimeout(() => {
        onOpenChange(false);
        setTimeout(() => {
          setSubmitted(false);
          setComment("");
          setSelectedNeeds([]);
        }, 250);
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.networkError);
    } finally {
      setSubmitting(false);
    }
  };

  const activeRating = hoverRating || rating;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0c1413]/45 backdrop-blur-xs" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[#dfe3de] bg-white p-6 shadow-[0_24px_64px_-24px_rgba(14,20,19,0.45)] focus:outline-none">
          {submitted ? (
            <div className="flex flex-col items-center py-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-teal-700 ring-1 ring-teal-200">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <Dialog.Title className="mt-4 text-lg font-bold text-[#0e1413]">
                {copy.thanksTitle}
              </Dialog.Title>
              <Dialog.Description className="mt-1.5 text-xs leading-relaxed text-[#5c6865]">
                {copy.thanksDesc}
              </Dialog.Description>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-200/80">
                    <MessageSquareHeart className="h-5 w-5" />
                  </div>
                  <div>
                    <Dialog.Title className="text-base font-bold tracking-tight text-[#0e1413]">
                      {copy.title}
                    </Dialog.Title>
                    <Dialog.Description className="mt-1 text-xs leading-relaxed text-[#5c6865]">
                      {copy.desc}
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

              {context && (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#e6eae5] bg-[#f7f9f7] px-3 py-2 text-[11px] text-[#55615e]">
                  <span className="font-semibold text-[#0e1413]">
                    {context.voiceName}
                  </span>
                  <span className="text-[#9aa5a2]">·</span>
                  <span className="font-mono">
                    {context.isBrowserLocal
                      ? copy.browserLocalTag
                      : context.provider}
                  </span>
                  {context.charCount > 0 && (
                    <>
                      <span className="text-[#9aa5a2]">·</span>
                      <span className="font-mono">
                        {context.charCount} {copy.charsUnit}
                      </span>
                    </>
                  )}
                </div>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
                {/* Step 1: Overall Usability Rating & Worked-Well Check */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#e5e9e4] bg-[#fafbfa] p-3">
                    <p className="text-[11px] font-semibold text-[#3f4a48]">
                      {copy.step1Label}
                    </p>
                    <div className="mt-2 flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          onClick={() => setRating(star)}
                          aria-label={`${star} stars`}
                          className="rounded-md p-0.5 transition-transform hover:scale-110 cursor-pointer"
                        >
                          <Star
                            className={cn(
                              "h-5 w-5 transition-colors",
                              star <= activeRating
                                ? "fill-amber-400 text-amber-400"
                                : "text-[#cfd6d3]"
                            )}
                          />
                        </button>
                      ))}
                      <span className="ml-1.5 text-[11px] font-medium text-[#5c6865]">
                        {copy.ratingLabels[activeRating]}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#e5e9e4] bg-[#fafbfa] p-3">
                    <p className="text-[11px] font-semibold text-[#3f4a48]">
                      {copy.step2Label}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setWorkedWell(true)}
                        className={cn(
                          "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all cursor-pointer",
                          workedWell
                            ? "border-teal-700 bg-teal-50 text-teal-900"
                            : "border-[#dfe3de] bg-white text-[#5d6865] hover:border-[#c3cbc7]"
                        )}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        {copy.smoothYes}
                      </button>
                      <button
                        type="button"
                        onClick={() => setWorkedWell(false)}
                        className={cn(
                          "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all cursor-pointer",
                          !workedWell
                            ? "border-amber-500 bg-amber-50 text-amber-950"
                            : "border-[#dfe3de] bg-white text-[#5d6865] hover:border-[#c3cbc7]"
                        )}
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                        {copy.smoothNo}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Step 2: Feature / Need Chips */}
                <div>
                  <p className="text-xs font-semibold text-[#0e1413]">
                    {copy.step3Label}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {FEEDBACK_NEED_OPTIONS.map((opt) => {
                      const active = selectedNeeds.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => toggleNeed(opt.id)}
                          className={cn(
                            "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer",
                            active
                              ? "border-teal-700 bg-teal-700 text-white shadow-2xs"
                              : "border-[#dde2dd] bg-[#f7f9f7] text-[#4c5754] hover:border-teal-600/50 hover:bg-teal-50/50 hover:text-teal-900"
                          )}
                        >
                          {getFeedbackNeedLabelForLocale(opt.id, uiLocale)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 3: Free-text comment */}
                <div>
                  <label
                    htmlFor="usability-feedback-comment"
                    className="block text-xs font-semibold text-[#0e1413]"
                  >
                    {copy.step4Label}
                  </label>
                  <textarea
                    id="usability-feedback-comment"
                    rows={3}
                    maxLength={1500}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={copy.commentPlaceholder}
                    className="mt-1.5 w-full resize-none rounded-xl border border-[#dfe3de] bg-[#fafbfa] px-3 py-2 text-xs text-[#0e1413] placeholder:text-[#8b9693] focus:border-teal-700/75 focus:bg-white focus:outline-none focus:ring-3 focus:ring-teal-700/10"
                  />
                </div>

                {/* Optional Contact Email */}
                <div>
                  <label
                    htmlFor="usability-feedback-email"
                    className="block text-[11px] font-medium text-[#5c6865]"
                  >
                    {copy.emailLabel}
                  </label>
                  <input
                    id="usability-feedback-email"
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1 w-full rounded-xl border border-[#dfe3de] bg-[#fafbfa] px-3 py-2 text-xs text-[#0e1413] placeholder:text-[#8b9693] focus:border-teal-700/75 focus:bg-white focus:outline-none focus:ring-3 focus:ring-teal-700/10"
                  />
                </div>

                {error && (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenChange(false)}
                      className="text-xs text-[#6a7673] transition-colors hover:text-[#0e1413] cursor-pointer"
                    >
                      {copy.maybeLater}
                    </button>
                    {onDismissForever && (
                      <button
                        type="button"
                        onClick={() => {
                          onDismissForever();
                          onOpenChange(false);
                        }}
                        className="text-[11px] text-[#95a09d] transition-colors hover:text-[#5c6865] cursor-pointer"
                      >
                        {copy.dontAskAgain}
                      </button>
                    )}
                  </div>

                  <Button type="submit" disabled={submitting} size="sm">
                    {submitting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        {copy.submitting}
                      </>
                    ) : (
                      copy.submitBtn
                    )}
                  </Button>
                </div>
              </form>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
