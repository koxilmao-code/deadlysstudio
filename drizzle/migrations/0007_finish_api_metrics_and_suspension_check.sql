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
    RETURN QUERY SELECT 'rate'::text, k.id, k.user_id, k.monthly_quota, k.used, k.scopes;
    RETURN;
  END IF;
  IF k.used >= k.monthly_quota THEN
    RETURN QUERY SELECT 'quota'::text, k.id, k.user_id, k.monthly_quota, k.used, k.scopes;
    RETURN;
  END IF;
  UPDATE public.api_keys SET used = k.used + 1, minute_used = k.minute_used + 1, last_used_at = now() WHERE id = k.id RETURNING * INTO k;
  RETURN QUERY SELECT 'ok'::text, k.id, k.user_id, k.monthly_quota, k.used, k.scopes;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.api_consume(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.api_consume(text) TO service_role;

CREATE OR REPLACE FUNCTION public.api_admin_metrics()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH monthly AS (
    SELECT * FROM public.api_requests WHERE created_at >= date_trunc('month', now())
  ), endpoint_counts AS (
    SELECT endpoint, count(*)::integer AS count FROM monthly GROUP BY endpoint ORDER BY count DESC LIMIT 8
  ), account_counts AS (
    SELECT user_id, count(*)::integer AS count FROM monthly GROUP BY user_id ORDER BY count DESC LIMIT 8
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM public.api_requests),
    'today', (SELECT count(*) FROM public.api_requests WHERE created_at >= date_trunc('day', now())),
    'month', (SELECT count(*) FROM monthly),
    'activeKeys', (SELECT count(*) FROM public.api_keys WHERE revoked_at IS NULL AND NOT suspended),
    'failed', (SELECT count(*) FROM monthly WHERE status >= 400 AND status <> 429),
    'rateLimited', (SELECT count(*) FROM monthly WHERE status = 429),
    'avgMs', COALESCE((SELECT round(avg(ms)) FROM monthly), 0),
    'availability', COALESCE((SELECT round((1 - count(*) FILTER (WHERE status >= 500)::numeric / NULLIF(count(*), 0)) * 1000) / 10 FROM monthly), 100),
    'bytes', COALESCE((SELECT sum(bytes) FROM monthly), 0),
    'endpoints', COALESCE((SELECT jsonb_agg(jsonb_build_array(endpoint, count)) FROM endpoint_counts), '[]'::jsonb),
    'accounts', COALESCE((SELECT jsonb_agg(jsonb_build_array(user_id, count)) FROM account_counts), '[]'::jsonb)
  );
$$;
REVOKE EXECUTE ON FUNCTION public.api_admin_metrics() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.api_admin_metrics() TO service_role;