import { getGoogleCloudAuthHeaders } from "@/lib/tts/google";
import { DUBBING_LANGUAGE_META, type DubbingLanguage } from "./config";
import { computeCharCostCny } from "./cost";

export interface MachineTranslationResult {
  text: string;
  charCount: number;
  costCny: number;
}

/**
 * Machine first-pass translation (机器初译) via Google Cloud Translation v2,
 * reusing the TTS credentials. A human reviewer always checks the output
 * before audio is delivered.
 *
 * Requires the Cloud Translation API to be enabled on the same GCP project.
 */
export async function machineTranslate(
  sourceZh: string,
  target: DubbingLanguage
): Promise<MachineTranslationResult> {
  const headers = await getGoogleCloudAuthHeaders();
  if (!headers) {
    throw new Error(
      "未配置 Google Cloud 凭据，无法机器初译。请手动填写译文，或配置 GOOGLE_APPLICATION_CREDENTIALS_JSON / GOOGLE_TTS_API_KEY。"
    );
  }

  const res = await fetch("https://translation.googleapis.com/language/translate/v2", {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({
      q: sourceZh,
      source: "zh-CN",
      target: DUBBING_LANGUAGE_META[target].googleTarget,
      format: "text",
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `Google Translation API 调用失败（${res.status}）。请确认已在 GCP 项目中启用 Cloud Translation API。${body.slice(0, 300)}`
    );
  }

  const payload = (await res.json()) as {
    data?: { translations?: Array<{ translatedText?: string }> };
  };
  const text = payload.data?.translations?.[0]?.translatedText?.trim() ?? "";
  if (!text) {
    throw new Error("Google Translation API 返回空结果。");
  }

  const charCount = Array.from(sourceZh).length;
  return {
    text,
    charCount,
    costCny: computeCharCostCny("translate", charCount),
  };
}
