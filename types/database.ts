export type UserTier = "free" | "pro";

export type TTSProviderName = "google" | "opensource" | "mimo" | "breeze";

export type TTSJobStatus = "pending" | "completed" | "failed";

export type CreditTransactionType =
  | "signup_bonus"
  | "purchase"
  | "usage"
  | "refund";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  credits_balance: number;
  tier: UserTier;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface TTSJob {
  id: string;
  user_id: string | null;
  provider: TTSProviderName;
  voice_id: string;
  voice_name: string | null;
  text_preview: string | null;
  text_hash: string;
  char_count: number;
  credits_charged: number;
  audio_url: string | null;
  cache_hit: boolean;
  status: TTSJobStatus;
  error_message: string | null;
  expires_at?: string | null;
  created_at: string;
}

export interface CreditTransaction {
  id: string;
  user_id: string;
  amount: number;
  type: CreditTransactionType;
  reference_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}
