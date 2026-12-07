ALTER TABLE public.talent_applications ADD COLUMN IF NOT EXISTS profile_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb;
CREATE OR REPLACE FUNCTION public.protect_talent_verification() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NOT NULL THEN
  IF TG_OP='INSERT' THEN
   IF NEW.verified_at IS NOT NULL OR NEW.verified_by IS NOT NULL OR NEW.roblox_user_id IS NOT NULL THEN RAISE EXCEPTION 'Creator verification is staff-managed'; END IF;
  ELSIF NEW.verified_at IS DISTINCT FROM OLD.verified_at OR NEW.verified_by IS DISTINCT FROM OLD.verified_by OR NEW.roblox_user_id IS DISTINCT FROM OLD.roblox_user_id THEN
   RAISE EXCEPTION 'Creator verification is staff-managed';
  END IF;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS talent_verification_guard ON public.talent_profiles;
CREATE TRIGGER talent_verification_guard BEFORE INSERT OR UPDATE ON public.talent_profiles FOR EACH ROW EXECUTE FUNCTION public.protect_talent_verification();
CREATE OR REPLACE FUNCTION public.validate_talent_application() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE snap jsonb;
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.job_id IS DISTINCT FROM OLD.job_id OR NEW.applicant_id IS DISTINCT FROM OLD.applicant_id OR NEW.message IS DISTINCT FROM OLD.message OR NEW.rate IS DISTINCT FROM OLD.rate OR NEW.portfolio_url IS DISTINCT FROM OLD.portfolio_url OR NEW.profile_snapshot IS DISTINCT FROM OLD.profile_snapshot THEN RAISE EXCEPTION 'Only application status may be changed'; END IF;
  IF OLD.status='hired' AND NEW.status<>'hired' THEN RAISE EXCEPTION 'Hired applications are retained for completed-job reviews'; END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT EXISTS(SELECT 1 FROM public.talent_jobs WHERE id=NEW.job_id AND status='open') THEN RAISE EXCEPTION 'This job is closed'; END IF;
 ELSE
  IF length(trim(NEW.message)) NOT BETWEEN 20 AND 2000 OR length(trim(coalesce(NEW.rate,''))) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Provide a pitch and starting rate'; END IF;
  SELECT jsonb_build_object('name',p.display_name,'headline',t.headline,'skills',t.skills,'tools',t.tools,'rate',t.rate,'contact_method',t.contact_method,'contact_value',t.contact_value,'portfolio',coalesce((SELECT jsonb_agg(jsonb_build_object('id',i.id,'title',i.title,'kind',i.kind,'external_url',i.external_url)) FROM public.talent_portfolio_items i WHERE i.user_id=t.user_id),'[]'::jsonb)) INTO snap FROM public.talent_profiles t JOIN public.profiles p ON p.id=t.user_id WHERE t.user_id=NEW.applicant_id AND p.is_public;
  IF snap IS NULL THEN RAISE EXCEPTION 'Publish a creator profile before applying'; END IF;
  NEW.profile_snapshot:=snap;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER talent_application_guard BEFORE INSERT OR UPDATE ON public.talent_applications FOR EACH ROW EXECUTE FUNCTION public.validate_talent_application();
CREATE OR REPLACE FUNCTION public.validate_talent_portfolio() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF length(trim(NEW.title)) NOT BETWEEN 2 AND 120 OR length(coalesce(NEW.description,''))>2000 THEN RAISE EXCEPTION 'Invalid portfolio title or description'; END IF;
 IF NEW.external_url IS NOT NULL AND (length(NEW.external_url)>500 OR NEW.external_url !~ '^https://[^[:space:]]+$') THEN RAISE EXCEPTION 'Portfolio links must use HTTPS'; END IF;
 IF NEW.kind='roblox' AND (NEW.external_url IS NULL OR NEW.external_url !~ '^https://(www\.)?roblox\.com/games/[0-9]+') THEN RAISE EXCEPTION 'Use a Roblox game link'; END IF;
 IF NEW.media_path IS NOT NULL AND (NEW.media_path NOT LIKE NEW.user_id::text||'/%' OR NEW.media_path LIKE '%..%') THEN RAISE EXCEPTION 'Use your own uploaded media'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER talent_portfolio_guard BEFORE INSERT OR UPDATE ON public.talent_portfolio_items FOR EACH ROW EXECUTE FUNCTION public.validate_talent_portfolio();
CREATE OR REPLACE FUNCTION public.api_queue_enter(_key uuid,_ticket uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE k public.api_keys%ROWTYPE; first_ticket uuid;
BEGIN
 SELECT * INTO k FROM public.api_keys WHERE id=_key;
 IF NOT FOUND THEN RETURN 'blocked'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(k.user_id::text,0));
 SELECT * INTO k FROM public.api_keys WHERE id=_key;
 IF k.revoked_at IS NOT NULL OR k.suspended OR EXISTS(SELECT 1 FROM public.api_account_blocks WHERE user_id=k.user_id) THEN RETURN 'blocked'; END IF;
 DELETE FROM public.api_queue WHERE user_id=k.user_id AND ((acquired_at IS NULL AND enqueued_at<clock_timestamp()-interval '90 seconds') OR acquired_at<clock_timestamp()-interval '120 seconds');
 IF NOT EXISTS(SELECT 1 FROM public.api_queue WHERE ticket=_ticket) AND (SELECT count(*) FROM public.api_queue WHERE user_id=k.user_id)>=6 THEN RETURN 'full'; END IF;
 INSERT INTO public.api_queue(ticket,key_id,user_id) VALUES(_ticket,_key,k.user_id) ON CONFLICT(ticket) DO NOTHING;
 IF NOT EXISTS(SELECT 1 FROM public.api_queue WHERE ticket=_ticket AND key_id=_key) THEN RETURN 'blocked'; END IF;
 IF EXISTS(SELECT 1 FROM public.api_queue WHERE user_id=k.user_id AND acquired_at IS NOT NULL AND ticket<>_ticket) THEN RETURN 'waiting'; END IF;
 SELECT ticket INTO first_ticket FROM public.api_queue WHERE user_id=k.user_id ORDER BY seq LIMIT 1;
 IF first_ticket=_ticket THEN UPDATE public.api_queue SET acquired_at=coalesce(acquired_at,clock_timestamp()) WHERE ticket=_ticket; RETURN 'ready'; END IF;
 RETURN 'waiting';
END $$;
REVOKE EXECUTE ON FUNCTION public.api_queue_enter(uuid,uuid) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.api_queue_enter(uuid,uuid) TO service_role;