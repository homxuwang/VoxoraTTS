import type { TTSProviderName } from "@/types/database";
import { BreezeBlueTTSProvider } from "./breeze";
import { GoogleCloudTTSProvider } from "./google";
import type { TTSProvider } from "./types";

const googleProvider = new GoogleCloudTTSProvider();
const breezeProvider = new BreezeBlueTTSProvider();

export function getTTSProvider(provider: TTSProviderName): TTSProvider {
  if (provider === "breeze") {
    return breezeProvider;
  }
  return googleProvider;
}

export * from "./types";
export * from "./billing";
export * from "./voices";
export { GoogleCloudTTSProvider } from "./google";
export { BreezeBlueTTSProvider } from "./breeze";
