CREATE TABLE public.api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  prefix text NOT NULL,
  key_hash text UNIQUE NOT NULL,
  scopes text[] NOT NULL DEFAULT ARRAY['games:read','history:read'],
  monthly_quota integer NOT NULL DEFAULT 500,
  rate_per_minute integer NOT NULL DEFAULT 60,
  used integer NOT NULL DEFAULT 0,
  period date NOT NULL DEFAULT (date_trunc('month', now())::date),
  minute_start timestamptz NOT NULL DEFAULT date_trunc('minute', now()),
  minute_used integer NOT NULL DEFAULT 0,
  revoked_at timestamptz,
  suspended boolean NOT NULL DEFAULT false,
  last_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.api_keys TO service_role;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.api_requests (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  key_id uuid NOT NULL REFERENCES public.api_keys(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  endpoint text NOT NULL,
  status integer NOT NULL,
  ms integer NOT NULL DEFAULT 0,
  bytes integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.api_requests TO service_role;
ALTER TABLE public.api_requests ENABLE ROW LEVEL SECURITY;
CREATE INDEX api_requests_created_idx ON public.api_requests(created_at DESC);
CREATE INDEX api_requests_user_created_idx ON public.api_requests(user_id, created_at DESC);
CREATE INDEX api_requests_key_minute_idx ON public.api_requests(key_id, created_at DESC);

CREATE TABLE public.api_subscriptions (
  user_id uuid PRIMARY KEY,
  plan text NOT NULL DEFAULT 'free',
  status text NOT NULL DEFAULT 'active',
  stripe_customer_id text,
  stripe_subscription_id text,
  current_period_start timestamptz NOT NULL DEFAULT now(),
  current_period_end timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.api_subscriptions TO authenticated;
GRANT ALL ON public.api_subscriptions TO service_role;
ALTER TABLE public.api_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own API plan" ON public.api_subscriptions FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.api_account_blocks (
  user_id uuid PRIMARY KEY,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.api_account_blocks TO service_role;
ALTER TABLE public.api_account_blocks ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.api_consume(_hash text)
RETURNS TABLE(outcome text, key_id uuid, owner uuid, quota integer, used integer, scopes text[])
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  k public.api_keys%ROWTYPE;
  blocked boolean;
BEGIN
  SELECT * INTO k FROM public.api_keys WHERE api_keys.key_hash = _hash FOR UPDATE;
  IF NOT FOUND OR k.revoked_at IS NOT NULL THEN
    RETURN QUERY SELECT 'invalid'::text, NULL::uuid, NULL::uuid, 0, 0, ARRAY[]::text[];
    RETURN;
  END IF;

  SELECT EXISTS (SELECT 1 FROM public.api_account_blocks b WHERE b.user_id = k.user_id) INTO blocked;
  IF k.suspended OR blocked THEN
    RETURN QUERY SELECT 'suspended'::text, k.id, k.user_id, k.monthly_quota, k.used, k.scopes;
    RETURN;
  END IF;

  IF k.period <> date_trunc('month', now())::date THEN
    UPDATE public.api_keys SET used = 0, period = date_trunc('month', now())::date WHERE id = k.id RETURNING * INTO k;
  END IF;
  IF k.minute_start < date_trunc('minute', now()) THEN
    UPDATE public.api_keys SET minute_used = 0, minute_start = date_trunc('minute', now()) WHERE id = k.id RETURNING * INTO k;
  END IF;

  IF k.minute_used >= k.rate_per_minute THEN
    RETURN QUERY SELECT 'rate'::text, k.id, k.user_id有时候, k.monthly_quota, k.used, k.scopes;
    RETURN;
  END IF;
  IF k.used >= k.monthly_quota THEN
    RETURN QUERY SELECT 'quota'::text, k.id, k.user_id, k.monthly_quota, k.used, k.scopes;
    RETURN;
  END IF;

  UPDATE public.api_keys
  SET used = k.used + 1, minute_used = k.minute_used + 1, last_used_at = now()
  WHERE id = k.id RETURNING * INTO k;
  RETURN QUERY SELECT 'ok'::text, k.id, k.user_id, k.monthly_quota, k.used, k.scopes;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.api_consume(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.api_consume(text) TO service_role;

CREATE TABLE public.talent_profiles (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  headline text NOT NULL,
  skills text[] NOT NULL DEFAULT '{}',
  portfolio_url text,
  rate text,
  available boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.talent_profiles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.talent_profiles TO authenticated;
GRANT ALL ON public.talent_profiles TO service_role;
ALTER TABLE public.talent_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Available talent is public" ON public.talent_profiles FOR SELECT TO anon, authenticated
  USING (available OR auth.uid() = user_id OR public.can_manage_team(auth.uid()));
CREATE POLICY "Creators add own talent profile" ON public.talent_profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Creators edit own talent profile" ON public.talent_profiles FOR UPDATE TO authenticated
  USING (auth.uid() = user_id OR public.can_manage_team(auth.uid()))
  WITH CHECK (auth.uid() = user_id OR public.can_manage_team(auth.uid()));
CREATE POLICY "Creators remove own talent profile" ON public.talent_profiles FOR DELETE TO authenticated
  USING (auth.uid() = user_id OR public.can_manage_team(auth.uid()));

CREATE TABLE public.talent_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  studio_name text NOT NULL,
  title text NOT NULL,
  role text NOT NULL,
  description text NOT NULL,
  budget text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.talent_jobs TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.talent_jobs TO authenticated;
GRANT ALL ON public.talent_jobs TO service_role;
ALTER TABLE public.talent_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Open recruitment is public" ON public.talent_jobs FOR SELECT TO anon, authenticated
  USING (status = 'open' OR auth.uid() = owner_id OR public.can_manage_team(auth.uid()));
CREATE POLICY "Studios post own roles" ON public.talent_jobs FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "Studios manage own roles" ON public.talent_jobs FOR UPDATE TO authenticated
  USING (auth.uid() = owner_id OR public.can_manage_team(auth.uid()))
  WITH CHECK (auth.uid() = owner_id OR public.can_manage_team(auth.uid()));
CREATE POLICY "Studios remove own roles" ON public.talent_jobs FOR DELETE TO authenticated
  USING (auth.uid() = owner_id OR public.can_manage_team(auth.uid()));

CREATE TABLE public.talent_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.talent_jobs(id) ON DELETE CASCADE,
  applicant_id uuid NOT NULL,
  message text NOT NULL,
  portfolio_url text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','shortlisted','declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(job_id, applicant_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.talent_applications TO authenticated;
GRANT ALL ON public.talent_applications TO service_role;
ALTER TABLE public.talent_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Applicants and studios read applications" ON public.talent_applications FOR SELECT TO authenticated
  USING (auth.uid() = applicant_id OR EXISTS (SELECT 1 FROM public.talent_jobs j WHERE j.id = job_id AND j.owner_id = auth.uid()) OR public.can_manage_team(auth.uid()));
CREATE POLICY "Creators apply to open roles" ON public.talent_applications FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = applicant_id AND EXISTS (SELECT 1 FROM public.talent_jobs j WHERE j.id = job_id AND j.status = 'open' AND j.owner_id <> auth.uid()));
CREATE POLICY "Studios review applications" ON public.talent_applications FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.talent_jobs j WHERE j.id = job_id AND j.owner_id = auth.uid()) OR public.can_manage_team(auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.talent_jobs j WHERE j.id = job_id AND j.owner_id = auth.uid()) OR public.can_manage_team(auth.uid()));
CREATE POLICY "Applicants withdraw pending applications" ON public.talent_applications FOR DELETE TO authenticated
  USING ((auth.uid() = applicant_id AND status = 'pending') OR public.can_manage_team(auth.uid()));

CREATE TRIGGER talent_profiles_updated_at BEFORE UPDATE ON public.talent_profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER talent_jobs_updated_at BEFORE UPDATE ON public.talent_jobs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER api_subscriptions_updated_at BEFORE UPDATE ON public.api_subscriptions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();