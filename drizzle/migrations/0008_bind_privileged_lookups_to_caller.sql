CREATE OR REPLACE FUNCTION public._lookup_allowed(_target uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT auth.uid() IS NULL OR _target = auth.uid()
    OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('owner','admin'));
$$;
REVOKE EXECUTE ON FUNCTION public._lookup_allowed(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public._lookup_allowed(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT public._lookup_allowed(_user_id) AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.can_manage_team(_user_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT public._lookup_allowed(_user_id) AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('owner','admin'));
$$;

CREATE OR REPLACE FUNCTION public.effective_tier(_uid uuid)
 RETURNS plan_tier LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT CASE WHEN NOT public._lookup_allowed(_uid) THEN 'free'::plan_tier ELSE
    COALESCE((SELECT CASE WHEN status IN ('active','trialing') AND (tier = 'free' OR tier = 'enterprise' OR current_period_end > now()) THEN tier ELSE 'free'::plan_tier END
    FROM public.subscriptions WHERE user_id = _uid), 'free'::plan_tier) END
$$;

CREATE OR REPLACE FUNCTION public.has_tier(_uid uuid, _min plan_tier)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT public._lookup_allowed(_uid) AND public.tier_rank(public.effective_tier(_uid)) >= public.tier_rank(_min)
$$;

DROP POLICY IF EXISTS "Metric visibility" ON public.game_metric_snapshots;
CREATE POLICY "Metric visibility" ON public.game_metric_snapshots FOR SELECT TO authenticated, anon
USING (EXISTS (SELECT 1 FROM public.games g WHERE g.id = game_metric_snapshots.game_id AND (
  (g.creator_id = auth.uid() AND (game_metric_snapshots.is_public_metric OR public.has_tier(auth.uid(), 'starter')))
  OR public.is_staff(auth.uid())
  OR (g.is_public AND game_metric_snapshots.is_public_metric))));