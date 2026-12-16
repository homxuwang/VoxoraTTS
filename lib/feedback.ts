import type { UILocale } from "@/lib/i18n";

export interface FeedbackNeedOption {
  id: string;
  zh: string;
  en: string;
  ja: string;
  ko: string;
  es: string;
  fr: string;
  de: string;
}

export const FEEDBACK_NEED_OPTIONS: readonly FeedbackNeedOption[] = [
  {
    id: "more_voices",
    zh: "更多语种 / 音色（韩/日/粤/方言）",
    en: "More voices & languages",
    ja: "対応言語・音声の追加",
    ko: "더 많은 언어 및 목소리",
    es: "Más voces e idiomas",
    fr: "Plus de voix et de langues",
    de: "Mehr Stimmen & Sprachen",
  },
  {
    id: "voice_cloning",
    zh: "声音克隆（上传参考音频）",
    en: "Voice cloning (reference audio)",
    ja: "音声クローン（参照音声）",
    ko: "음성 복제 (참조 오디오)",
    es: "Clonación de voz",
    fr: "Clonage vocal",
    de: "Stimmenklonen (Referenz-Audio)",
  },
  {
    id: "longer_text",
    zh: "更长文本 / 批量与字幕导出",
    en: "Longer text / batch / SRT",
    ja: "長文対応・一括/SRT出力",
    ko: "더 긴 텍스트 / 일괄·SRT 내보내기",
    es: "Textos más largos / lote / SRT",
    fr: "Textes plus longs / lot / SRT",
    de: "Längere Texte / Batch / SRT",
  },
  {
    id: "faster_speed",
    zh: "生成提速 / 本地模型更快",
    en: "Faster speed / local inference",
    ja: "生成速度・ローカル推論の高速化",
    ko: "더 빠른 생성 / 로컬 속도 개선",
    es: "Mayor velocidad / modelo local",
    fr: "Génération plus rapide / local",
    de: "Schnellere Synthese / lokal",
  },
  {
    id: "emotion_control",
    zh: "更丰富的情绪与停顿控制",
    en: "Richer emotion & pacing",
    ja: "感情表現・間（ポーズ）の制御",
    ko: "더 풍부한 감정·호흡 조절",
    es: "Mejor control de emoción y pausas",
    fr: "Meilleur contrôle des émotions",
    de: "Bessere Emotion & Pausensteuerung",
  },
  {
    id: "api_access",
    zh: "开放开发者 API 接口",
    en: "Developer API access",
    ja: "開発者向け API の提供",
    ko: "개발자 API 지원",
    es: "Acceso a API para desarrolladores",
    fr: "Accès API développeur",
    de: "Entwickler-API-Zugang",
  },
  {
    id: "higher_quota",
    zh: "更高免费额度 / 价格方案",
    en: "Higher free limits / pricing",
    ja: "無料枠の拡大・料金プラン",
    ko: "더 높은 무료 한도 / 요금제",
    es: "Más cuota gratis / precios",
    fr: "Limites gratuites plus élevées",
    de: "Höheres Gratis-Limit / Preise",
  },
  {
    id: "bug_issue",
    zh: "播放、下载或合成遇到异常",
    en: "Playback or synthesis issue",
    ja: "再生・ダウンロード・合成の不具合",
    ko: "재생·다운로드 또는 합성 오류",
    es: "Problema de reproducción o síntesis",
    fr: "Problème de lecture ou synthèse",
    de: "Wiedergabe- oder Synthesefehler",
  },
] as const;

export const VALID_FEEDBACK_NEED_IDS = new Set<string>(
  FEEDBACK_NEED_OPTIONS.map((item) => item.id)
);

export function getFeedbackNeedLabelForLocale(
  id: string,
  uiLocale: UILocale
): string {
  const found = FEEDBACK_NEED_OPTIONS.find((item) => item.id === id);
  if (!found) return id;
  return found[uiLocale] ?? found.en;
}

export function getFeedbackNeedLabel(id: string, isZh: boolean): string {
  return getFeedbackNeedLabelForLocale(id, isZh ? "zh" : "en");
}
