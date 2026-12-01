import type { TTSProviderName } from "@/types/database";
import { BreezeBlueTTSProvider } from "./breeze";
import { GoogleCloudTTSProvider } from "./google";
import { MiMoTTSProvider } from "./mimo";
import type { TTSProvider } from "./types";

const googleProvider = new GoogleCloudTTSProvider();
const mimoProvider = new MiMoTTSProvider();
const breezeProvider = new BreezeBlueTTSProvider();

export function getTTSProvider(provider: TTSProviderName): TTSProvider {
  if (provider === "breeze") {
    return breezeProvider;
  }
  if (provider === "mimo") {
    return mimoProvider;
  }
  return googleProvider;
}

export * from "./types";
export * from "./billing";
export * from "./voices";
export { GoogleCloudTTSProvider } from "./google";
export { MiMoTTSProvider, MIMO_VOICE_DESIGN_ID } from "./mimo";
export { BreezeBlueTTSProvider } from "./breeze";
