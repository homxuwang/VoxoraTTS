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
import { FEEDBACK_NEED_OPTIONS } from "@/lib/feedback";
import { cn } from "@/lib/utils";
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

const RATING_LABELS_ZH = ["", "很差", "需改进", "一般", "好用", "非常满意"];
const RATING_LABELS_EN = ["", "Poor", "Needs work", "Okay", "Good", "Love it"];

export function UsabilityFeedbackModal({
  open,
  onOpenChange,
  context,
  defaultEmail,
  onSubmitted,
  onDismissForever,
}: UsabilityFeedbackModalProps) {
  const { locale } = useLanguage();
  const isZh = locale === "zh";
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
      setError(
        isZh
          ? "请输入有效的邮箱地址，或留空不填。"
          : "Please enter a valid email address or leave it blank."
      );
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
          throw new Error(
            data.error ||
              (isZh ? "提交失败，请稍后重试。" : "Submission failed. Please retry.")
          );
        }
      }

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
      setError(
        err instanceof Error
          ? err.message
          : isZh
            ? "网络错误，请稍后重试。"
            : "Network error. Please try again."
      );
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
                {isZh ? "感谢你的宝贵反馈！" : "Thank you for your feedback!"}
              </Dialog.Title>
              <Dialog.Description className="mt-1.5 text-xs leading-relaxed text-[#5c6865]">
                {isZh
                  ? "我们会认真查看每一条需求，并优先迭代大家最关注的功能与音色。"
                  : "We read every submission and prioritize the features and voices you ask for most."}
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
                      {isZh
                        ? "刚生成的语音好用吗？告诉我们你的需求"
                        : "How was your generated voice? Share your needs"}
                    </Dialog.Title>
                    <Dialog.Description className="mt-1 text-xs leading-relaxed text-[#5c6865]">
                      {isZh
                        ? "只需 15 秒：帮助我们改进音质、稳定性，并决定下一个上线的新功能。"
                        : "Takes 15 seconds — help us improve quality and prioritize what we build next."}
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
                      ? isZh
                        ? "浏览器本地 ONNX"
                        : "Browser Local ONNX"
                      : context.provider}
                  </span>
                  {context.charCount > 0 && (
                    <>
                      <span className="text-[#9aa5a2]">·</span>
                      <span className="font-mono">
                        {context.charCount} {isZh ? "字" : "chars"}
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
                      {isZh ? "1. 整体体验评分" : "1. Overall experience"}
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
                        {isZh
                          ? RATING_LABELS_ZH[activeRating]
                          : RATING_LABELS_EN[activeRating]}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#e5e9e4] bg-[#fafbfa] p-3">
                    <p className="text-[11px] font-semibold text-[#3f4a48]">
                      {isZh ? "2. 生成与播放是否顺畅？" : "2. Did playback work smoothly?"}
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
                        {isZh ? "顺畅可用" : "Yes"}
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
                        {isZh ? "遇到问题" : "Had issues"}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Step 2: Feature / Need Chips */}
                <div>
                  <p className="text-xs font-semibold text-[#0e1413]">
                    {isZh
                      ? "3. 你最希望增加或改进哪些方面？（可多选）"
                      : "3. What features or improvements do you need most?"}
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
                          {isZh ? opt.zh : opt.en}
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
                    {isZh
                      ? "4. 具体需求、使用场景或遇到的问题（选填）"
                      : "4. Specific use case, issue, or feature request (optional)"}
                  </label>
                  <textarea
                    id="usability-feedback-comment"
                    rows={3}
                    maxLength={1500}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={
                      isZh
                        ? "例如：想要某某语言的更自然音色、希望支持 SRT 字幕导出、或反馈刚才合成哪里不够自然..."
                        : "e.g., Specific language/accent needed, SRT batch export, or anything that felt off..."
                    }
                    className="mt-1.5 w-full resize-none rounded-xl border border-[#dfe3de] bg-[#fafbfa] px-3 py-2 text-xs text-[#0e1413] placeholder:text-[#8b9693] focus:border-teal-700/75 focus:bg-white focus:outline-none focus:ring-3 focus:ring-teal-700/10"
                  />
                </div>

                {/* Optional Contact Email */}
                <div>
                  <label
                    htmlFor="usability-feedback-email"
                    className="block text-[11px] font-medium text-[#5c6865]"
                  >
                    {isZh
                      ? "联系邮箱（选填，新功能上线时可通知你）"
                      : "Email (optional — so we can notify you when requested features ship)"}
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
                      {isZh ? "稍后再说" : "Maybe later"}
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
                        {isZh ? "不再自动弹出" : "Don't ask again"}
                      </button>
                    )}
                  </div>

                  <Button type="submit" disabled={submitting} size="sm">
                    {submitting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        {isZh ? "提交中..." : "Submitting..."}
                      </>
                    ) : isZh ? (
                      "提交反馈"
                    ) : (
                      "Submit Feedback"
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
