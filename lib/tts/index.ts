import type { TTSProviderName } from "@/types/database";
import { BreezeBlueTTSProvider } from "./breeze";
import { GoogleCloudTTSProvider } from "./google";
import { MiMoTTSProvider } from "./mimo";
import { OpenSourceTTSProvider } from "./opensource";
import type { TTSProvider } from "./types";

const googleProvider = new GoogleCloudTTSProvider();
const opensourceProvider = new OpenSourceTTSProvider();
const mimoProvider = new MiMoTTSProvider();
const breezeProvider = new BreezeBlueTTSProvider();

export function getTTSProvider(provider: TTSProviderName): TTSProvider {
  if (provider === "breeze") {
    return breezeProvider;
  }
  if (provider === "mimo") {
    return mimoProvider;
  }
  if (provider === "opensource") {
    return opensourceProvider;
  }
  return googleProvider;
}

export * from "./types";
export * from "./billing";
export * from "./voices";
export { GoogleCloudTTSProvider, loadGoogleAccountPool } from "./google";
export {
  OpenSourceTTSProvider,
  loadOpenSourceNodePool,
  resolveOpenSourceFallbackVoice,
} from "./opensource";
export {
  MiMoTTSProvider,
  MIMO_VOICE_DESIGN_ID,
  loadMiMoAccountPool,
} from "./mimo";
export { BreezeBlueTTSProvider, loadBreezeAccountPool } from "./breeze";
