-- =============================================================================
-- VoxoraTTS Initial Database Schema & Atomic Credit RPCs
-- Migration: 0001_initial_schema.sql
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Profiles Table (linked 1:1 with auth.users)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  full_name text,
  avatar_url text,
  credits_balance integer NOT NULL DEFAULT 100 CHECK (credits_balance >= 0),
  tier text NOT NULL DEFAULT 'free' CHECK (tier IN ('free', 'pro')),
  stripe_customer_id text UNIQUE,
  stripe_subscription_id text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Keep updated_at current automatically
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. TTS Jobs Table (tracks both anonymous free and authenticated pro jobs)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tts_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  provider text NOT NULL CHECK (provider IN ('google', 'breeze')),
  voice_id text NOT NULL,
  voice_name text,
  text_preview text,
  text_hash text NOT NULL,
  char_count integer NOT NULL CHECK (char_count > 0),
  credits_charged integer NOT NULL DEFAULT 0 CHECK (credits_charged >= 0),
  audio_url text,
  cache_hit boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tts_jobs_user_created
  ON public.tts_jobs (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_tts_jobs_text_hash
  ON public.tts_jobs (text_hash);

-- -----------------------------------------------------------------------------
-- 3. Credit Transactions Ledger (immutable audit log)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.credit_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount integer NOT NULL,
  type text NOT NULL CHECK (type IN ('signup_bonus', 'purchase', 'usage', 'refund')),
  reference_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_credit_transactions_user_created
  ON public.credit_transactions (user_id, created_at DESC);

-- Prevent duplicate credit grants/deductions/refunds for the same reference
CREATE UNIQUE INDEX IF NOT EXISTS idx_credit_transactions_idempotent_ref
  ON public.credit_transactions (type, reference_id)
  WHERE reference_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 4. Auto-Provision Profile + 100 Trial Credits on User Signup
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url, credits_balance, tier)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name'),
    NEW.raw_user_meta_data ->> 'avatar_url',
    100,
    'free'
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.credit_transactions (user_id, amount, type, reference_id, metadata)
  VALUES (
    NEW.id,
    100,
    'signup_bonus',
    NEW.id::text,
    jsonb_build_object('reason', 'Welcome trial credits')
  )
  ON CONFLICT (type, reference_id) WHERE reference_id IS NOT NULL DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 5. Atomic Credit RPC Functions (FOR UPDATE row locking)
-- -----------------------------------------------------------------------------

-- Atomically checks balance with row lock, deducts credits, and logs usage.
-- Raises an exception if user does not exist or has insufficient credits.
CREATE OR REPLACE FUNCTION public.deduct_credits(
  p_user_id uuid,
  p_amount integer,
  p_job_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_balance integer;
  v_new_balance integer;
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'INVALID_AMOUNT: Deduction amount must be positive'
      USING ERRCODE = '22023';
  END IF;

  -- Lock the user's profile row for the duration of this transaction
  SELECT credits_balance
    INTO v_balance
    FROM public.profiles
   WHERE id = p_user_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PROFILE_NOT_FOUND: User profile % not found', p_user_id
      USING ERRCODE = 'P0002';
  END IF;

  IF v_balance < p_amount THEN
    RAISE EXCEPTION 'INSUFFICIENT_CREDITS: Balance % is less than required %', v_balance, p_amount
      USING ERRCODE = 'P0001';
  END IF;

  v_new_balance := v_balance - p_amount;

  UPDATE public.profiles
     SET credits_balance = v_new_balance
   WHERE id = p_user_id;

  INSERT INTO public.credit_transactions (user_id, amount, type, reference_id, metadata)
  VALUES (
    p_user_id,
    -p_amount,
    'usage',
    p_job_id::text,
    jsonb_build_object('job_id', p_job_id)
  );

  RETURN v_new_balance;
END;
$$;

-- Atomically refunds credits if upstream TTS API fails.
-- Idempotent per job_id: calling twice for the same p_job_id will not double-refund.
CREATE OR REPLACE FUNCTION public.refund_credits(
  p_user_id uuid,
  p_amount integer,
  p_job_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_balance integer;
  v_new_balance integer;
  v_already_refunded boolean;
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'INVALID_AMOUNT: Refund amount must be positive'
      USING ERRCODE = '22023';
  END IF;

  SELECT credits_balance
    INTO v_balance
    FROM public.profiles
   WHERE id = p_user_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PROFILE_NOT_FOUND: User profile % not found', p_user_id
      USING ERRCODE = 'P0002';
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM public.credit_transactions
     WHERE type = 'refund'
       AND reference_id = p_job_id::text
  ) INTO v_already_refunded;

  IF v_already_refunded THEN
    RETURN v_balance;
  END IF;

  v_new_balance := v_balance + p_amount;

  UPDATE public.profiles
     SET credits_balance = v_new_balance
   WHERE id = p_user_id;

  INSERT INTO public.credit_transactions (user_id, amount, type, reference_id, metadata)
  VALUES (
    p_user_id,
    p_amount,
    'refund',
    p_job_id::text,
    jsonb_build_object('job_id', p_job_id, 'reason', 'Upstream TTS synthesis failure')
  );

  RETURN v_new_balance;
END;
$$;

-- Atomically adds purchased or subscription credits (idempotent via reference_id)
CREATE OR REPLACE FUNCTION public.grant_purchased_credits(
  p_user_id uuid,
  p_amount integer,
  p_reference_id text,
  p_upgrade_to_pro boolean DEFAULT false,
  p_stripe_customer_id text DEFAULT NULL,
  p_stripe_subscription_id text DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_balance integer;
  v_new_balance integer;
  v_already_granted boolean;
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'INVALID_AMOUNT: Grant amount must be positive'
      USING ERRCODE = '22023';
  END IF;

  SELECT credits_balance
    INTO v_balance
    FROM public.profiles
   WHERE id = p_user_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PROFILE_NOT_FOUND: User profile % not found', p_user_id
      USING ERRCODE = 'P0002';
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM public.credit_transactions
     WHERE type = 'purchase'
       AND reference_id = p_reference_id
  ) INTO v_already_granted;

  IF v_already_granted THEN
    RETURN v_balance;
  END IF;

  v_new_balance := v_balance + p_amount;

  UPDATE public.profiles
     SET credits_balance = v_new_balance,
         tier = CASE WHEN p_upgrade_to_pro THEN 'pro' ELSE tier END,
         stripe_customer_id = COALESCE(p_stripe_customer_id, stripe_customer_id),
         stripe_subscription_id = COALESCE(p_stripe_subscription_id, stripe_subscription_id)
   WHERE id = p_user_id;

  INSERT INTO public.credit_transactions (user_id, amount, type, reference_id, metadata)
  VALUES (
    p_user_id,
    p_amount,
    'purchase',
    p_reference_id,
    jsonb_build_object(
      'upgrade_to_pro', p_upgrade_to_pro,
      'stripe_customer_id', p_stripe_customer_id,
      'stripe_subscription_id', p_stripe_subscription_id
    )
  );

  RETURN v_new_balance;
END;
$$;

-- Restrict RPC execution strictly to service_role (never callable directly from browser)
REVOKE ALL ON FUNCTION public.deduct_credits(uuid, integer, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.deduct_credits(uuid, integer, uuid) TO service_role;

REVOKE ALL ON FUNCTION public.refund_credits(uuid, integer, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refund_credits(uuid, integer, uuid) TO service_role;

REVOKE ALL ON FUNCTION public.grant_purchased_credits(uuid, integer, text, boolean, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.grant_purchased_credits(uuid, integer, text, boolean, text, text) TO service_role;

-- -----------------------------------------------------------------------------
-- 6. Row Level Security (RLS)
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tts_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_transactions ENABLE ROW LEVEL SECURITY;

-- Profiles: users can read their own profile only (mutations go through server/service_role)
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- TTS Jobs: users can view their own completed/failed/pending jobs
DROP POLICY IF EXISTS "Users can view own tts jobs" ON public.tts_jobs;
CREATE POLICY "Users can view own tts jobs"
  ON public.tts_jobs
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Credit Transactions: users can view their own ledger entries
DROP POLICY IF EXISTS "Users can view own credit transactions" ON public.credit_transactions;
CREATE POLICY "Users can view own credit transactions"
  ON public.credit_transactions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);
