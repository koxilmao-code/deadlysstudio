DROP POLICY IF EXISTS "Metric visibility" ON public.game_metric_snapshots;
CREATE POLICY "Metric visibility" ON public.game_metric_snapshots FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.games g WHERE g.id = game_metric_snapshots.game_id AND (
  (g.creator_id = auth.uid() AND (game_metric_snapshots.is_public_metric OR public.has_tier(auth.uid(), 'starter')))
  OR public.is_staff(auth.uid())
  OR (g.is_public AND game_metric_snapshots.is_public_metric))));
CREATE POLICY "Public metric visibility" ON public.game_metric_snapshots FOR SELECT TO anon
USING (game_metric_snapshots.is_public_metric AND EXISTS (SELECT 1 FROM public.games g WHERE g.id = game_metric_snapshots.game_id AND g.is_public));