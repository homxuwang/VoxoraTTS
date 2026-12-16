export interface FeedbackNeedOption {
  id: string;
  zh: string;
  en: string;
}

export const FEEDBACK_NEED_OPTIONS: readonly FeedbackNeedOption[] = [
  {
    id: "more_voices",
    zh: "更多语种 / 音色（韩/日/粤/方言）",
    en: "More voices & languages",
  },
  {
    id: "voice_cloning",
    zh: "声音克隆（上传参考音频）",
    en: "Voice cloning (reference audio)",
  },
  {
    id: "longer_text",
    zh: "更长文本 / 批量与字幕导出",
    en: "Longer text / batch / SRT",
  },
  {
    id: "faster_speed",
    zh: "生成提速 / 本地模型更快",
    en: "Faster speed / local inference",
  },
  {
    id: "emotion_control",
    zh: "更丰富的情绪与停顿控制",
    en: "Richer emotion & pacing",
  },
  {
    id: "api_access",
    zh: "开放开发者 API 接口",
    en: "Developer API access",
  },
  {
    id: "higher_quota",
    zh: "更高免费额度 / 价格方案",
    en: "Higher free limits / pricing",
  },
  {
    id: "bug_issue",
    zh: "播放、下载或合成遇到异常",
    en: "Playback or synthesis issue",
  },
] as const;

export const VALID_FEEDBACK_NEED_IDS = new Set<string>(
  FEEDBACK_NEED_OPTIONS.map((item) => item.id)
);

export function getFeedbackNeedLabel(id: string, isZh: boolean): string {
  const found = FEEDBACK_NEED_OPTIONS.find((item) => item.id === id);
  if (!found) return id;
  return isZh ? found.zh : found.en;
}
