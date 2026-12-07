CREATE OR REPLACE FUNCTION public.talent_review_is_publishable(_review uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS (SELECT 1 FROM public.talent_reviews r JOIN public.talent_jobs j ON j.id=r.job_id JOIN public.talent_applications a ON a.job_id=j.id WHERE r.id=_review AND j.status='closed' AND j.owner_id=r.studio_id AND a.applicant_id=r.reviewer_id AND a.status='hired');
$$;
REVOKE ALL ON FUNCTION public.talent_review_is_publishable(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.talent_review_is_publishable(uuid) TO anon,authenticated,service_role;
ALTER POLICY "Studio reviews are public" ON public.talent_reviews USING (reviewer_id=auth.uid() OR studio_id=auth.uid() OR public.talent_review_is_publishable(id));
REVOKE SELECT ON public.public_game_metrics FROM anon,authenticated;
CREATE OR REPLACE FUNCTION public.trending_feed(_platform text, _genre text, _sort text, _limit integer) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 WITH candidates AS (
 SELECT g.*, (SELECT row_to_json(s) FROM public.game_metric_snapshots s WHERE s.game_id=g.id AND s.is_public_metric AND s.captured_at>=now()-interval '14 days' ORDER BY s.captured_at DESC LIMIT 1) AS latest,
 (SELECT s.visits FROM public.game_metric_snapshots s WHERE s.game_id=g.id AND s.is_public_metric AND s.captured_at>=now()-interval '14 days' AND s.visits IS NOT NULL ORDER BY s.captured_at LIMIT 1) AS first_visits
 FROM public.games g WHERE g.is_public AND (_platform='all' OR g.platform::text=_platform) AND (_genre='all' OR g.genre=_genre)
 ), ranked AS (
 SELECT c.*, CASE WHEN first_visits>0 THEN ((latest->>'visits')::numeric-first_visits)/first_visits ELSE NULL END AS growth FROM candidates c
 ), limited AS (
 SELECT * FROM ranked ORDER BY CASE _sort WHEN 'growth' THEN growth WHEN 'visits' THEN (latest->>'visits')::numeric ELSE (latest->>'ccu')::numeric END DESC NULLS LAST, id LIMIT GREATEST(0,LEAST(_limit,500))
 ) SELECT COALESCE(jsonb_agg(to_jsonb(l)-'first_visits'),'[]'::jsonb) FROM limited l;
$$;
REVOKE ALL ON FUNCTION public.trending_feed(text,text,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.trending_feed(text,text,text,integer) TO service_role;
