CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE public.studio_webhook_config (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  secret text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.studio_webhook_config TO service_role;
ALTER TABLE public.studio_webhook_config ENABLE ROW LEVEL SECURITY;
INSERT INTO public.studio_webhook_config (secret) VALUES (encode(extensions.gen_random_bytes(32), 'hex'));

CREATE TABLE public.studio_webhooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  game_id uuid NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  url_ciphertext bytea NOT NULL,
  url_mask text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  deliveries integer NOT NULL DEFAULT 0,
  failures integer NOT NULL DEFAULT 0,
  last_status integer,
  last_delivered_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, game_id)
);
GRANT ALL ON public.studio_webhooks TO service_role;
ALTER TABLE public.studio_webhooks ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.studio_alert_state (
  game_id uuid PRIMARY KEY REFERENCES public.games(id) ON DELETE CASCADE,
  last_playing integer NOT NULL,
  peak_playing integer NOT NULL,
  last_icon_url text,
  last_description text,
  last_ccu_alert_at timestamptz,
  last_peak_alert_at timestamptz,
  last_content_alert_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.studio_alert_state TO service_role;
ALTER TABLE public.studio_alert_state ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.studio_webhook_deliveries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  webhook_id uuid NOT NULL REFERENCES public.studio_webhooks(id) ON DELETE CASCADE,
  kind text NOT NULL,
  status integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.studio_webhook_deliveries TO service_role;
ALTER TABLE public.studio_webhook_deliveries ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.save_studio_webhook(_game_id uuid, _url text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _key text; _mask text; _parts text[];
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.games WHERE id=_game_id AND creator_id=auth.uid() AND platform='roblox') THEN
    RAISE EXCEPTION 'Choose one of your own Roblox games';
  END IF;
  _url := trim(_url);
  IF length(_url) > 500 OR _url !~ '^https://(canary\.|ptb\.)?discord(app)?\.com/api/webhooks/[0-9]+/[A-Za-z0-9._-]+$' THEN
    RAISE EXCEPTION 'Enter a valid Discord channel webhook URL';
  END IF;
  SELECT secret INTO _key FROM public.studio_webhook_config WHERE id=true;
  _parts := regexp_match(_url, '/webhooks/([0-9]+)/');
  _mask := 'discord.com/api/webhooks/' || left(_parts[1], 6) || '/••••';
  INSERT INTO public.studio_webhooks (user_id,game_id,url_ciphertext,url_mask)
  VALUES (auth.uid(),_game_id,extensions.pgp_sym_encrypt(_url,_key),_mask)
  ON CONFLICT (user_id,game_id) DO UPDATE SET url_ciphertext=EXCLUDED.url_ciphertext,url_mask=EXCLUDED.url_mask,enabled=true,last_error=NULL,updated_at=now();
  RETURN _mask;
END;
$$;
REVOKE ALL ON FUNCTION public.save_studio_webhook(uuid,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.save_studio_webhook(uuid,text) TO authenticated, service_role;

CREATE FUNCTION public.list_studio_webhooks()
RETURNS TABLE(id uuid, game_id uuid, game_name text, external_game_id text, url_mask text, enabled boolean, deliveries integer, failures integer, last_status integer, last_delivered_at timestamptz, last_error text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT w.id,w.game_id,g.name,g.external_game_id,w.url_mask,w.enabled,w.deliveries,w.failures,w.last_status,w.last_delivered_at,w.last_error,w.created_at
  FROM public.studio_webhooks w JOIN public.games g ON g.id=w.game_id
  WHERE w.user_id=auth.uid() AND auth.uid() IS NOT NULL ORDER BY w.created_at DESC;
$$;
REVOKE ALL ON FUNCTION public.list_studio_webhooks() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.list_studio_webhooks() TO authenticated, service_role;

CREATE FUNCTION public.studio_webhook_url(_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT extensions.pgp_sym_decrypt(w.url_ciphertext,c.secret) FROM public.studio_webhooks w, public.studio_webhook_config c WHERE w.id=_id AND c.id=true;
$$;
REVOKE ALL ON FUNCTION public.studio_webhook_url(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.studio_webhook_url(uuid) TO service_role;

CREATE FUNCTION public.evaluate_studio_alerts(_universe_id bigint, _playing integer, _icon_url text, _description text)
RETURNS TABLE(webhook_id uuid, destination text, game_name text, events text[])
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g record; s record; w record; _events text[]; _key text;
BEGIN
  SELECT secret INTO _key FROM public.studio_webhook_config WHERE id=true;
  FOR g IN SELECT id,name FROM public.games WHERE platform='roblox' AND external_game_id=_universe_id::text LOOP
    SELECT * INTO s FROM public.studio_alert_state WHERE game_id=g.id;
    IF NOT FOUND THEN
      INSERT INTO public.studio_alert_state(game_id,last_playing,peak_playing,last_icon_url,last_description)
      VALUES(g.id,_playing,GREATEST(_playing,0),_icon_url,_description);
      CONTINUE;
    END IF;
    _events := ARRAY[]::text[];
    IF s.last_playing IS DISTINCT FROM _playing
       AND abs(_playing-s.last_playing)::numeric / GREATEST(abs(s.last_playing),1) > 0.20
       AND (s.last_ccu_alert_at IS NULL OR s.last_ccu_alert_at < now()-interval '60 minutes') THEN
      _events := array_append(_events, format('Player count %s %s%%: %s → %s', CASE WHEN _playing>s.last_playing THEN 'spiked' ELSE 'dropped' END, round(abs(_playing-s.last_playing)::numeric/GREATEST(abs(s.last_playing),1)*100),s.last_playing,_playing));
    END IF;
    IF _playing > s.peak_playing AND (s.last_peak_alert_at IS NULL OR s.last_peak_alert_at < now()-interval '60 minutes') THEN
      _events := array_append(_events, format('New all-time tracked peak: %s players (previous %s)',_playing,s.peak_playing));
    END IF;
    IF (s.last_icon_url IS DISTINCT FROM _icon_url OR s.last_description IS DISTINCT FROM _description)
       AND (s.last_content_alert_at IS NULL OR s.last_content_alert_at < now()-interval '60 minutes') THEN
      _events := array_append(_events, CASE WHEN s.last_icon_url IS DISTINCT FROM _icon_url THEN 'Game icon updated' ELSE 'Game description updated' END);
    END IF;
    UPDATE public.studio_alert_state SET last_playing=_playing,peak_playing=GREATEST(peak_playing,_playing),last_icon_url=_icon_url,last_description=_description,
      last_ccu_alert_at=CASE WHEN EXISTS(SELECT 1 FROM unnest(_events) e WHERE e LIKE 'Player count%') THEN now() ELSE last_ccu_alert_at END,
      last_peak_alert_at=CASE WHEN EXISTS(SELECT 1 FROM unnest(_events) e WHERE e LIKE 'New all-time%') THEN now() ELSE last_peak_alert_at END,
      last_content_alert_at=CASE WHEN EXISTS(SELECT 1 FROM unnest(_events) e WHERE e IN ('Game icon updated','Game description updated')) THEN now() ELSE last_content_alert_at END,
      updated_at=now() WHERE game_id=g.id;
    IF cardinality(_events)>0 THEN
      FOR w IN SELECT id,url_ciphertext FROM public.studio_webhooks WHERE game_id=g.id AND enabled LOOP
        webhook_id:=w.id; destination:=extensions.pgp_sym_decrypt(w.url_ciphertext,_key); game_name:=g.name; events:=_events; RETURN NEXT;
      END LOOP;
    END IF;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.evaluate_studio_alerts(bigint,integer,text,text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.evaluate_studio_alerts(bigint,integer,text,text) TO service_role;

CREATE FUNCTION public.record_studio_delivery(_webhook_id uuid, _kind text, _status integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.studio_webhook_deliveries(webhook_id,kind,status) VALUES(_webhook_id,left(_kind,40),_status);
  UPDATE public.studio_webhooks SET deliveries=deliveries+1,failures=failures+CASE WHEN _status>=400 THEN 1 ELSE 0 END,
    last_status=_status,last_delivered_at=now(),last_error=CASE WHEN _status>=400 THEN 'Discord returned HTTP '||_status ELSE NULL END,
    enabled=CASE WHEN _status IN (401,404,410) THEN false ELSE enabled END,updated_at=now() WHERE id=_webhook_id;
END;
$$;
REVOKE ALL ON FUNCTION public.record_studio_delivery(uuid,text,integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_studio_delivery(uuid,text,integer) TO service_role;

ALTER TABLE public.talent_profiles
  ADD COLUMN contact_method text,
  ADD COLUMN contact_value text,
  ADD COLUMN availability text NOT NULL DEFAULT 'open',
  ADD COLUMN tools text[] NOT NULL DEFAULT '{}',
  ADD COLUMN roblox_username text,
  ADD COLUMN roblox_user_id bigint,
  ADD COLUMN verified_at timestamptz,
  ADD COLUMN verified_by uuid;
ALTER TABLE public.talent_profiles ADD CONSTRAINT talent_availability_valid CHECK (availability IN ('open','full_time','busy'));
ALTER TABLE public.talent_profiles ADD CONSTRAINT talent_contact_valid CHECK (contact_method IS NULL OR contact_method IN ('discord','x','email','website'));

DROP POLICY "Available talent is public" ON public.talent_profiles;
CREATE POLICY "Talent profiles are public" ON public.talent_profiles FOR SELECT TO anon,authenticated USING (true);

CREATE FUNCTION public.protect_talent_verification()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND (NEW.verified_at IS DISTINCT FROM OLD.verified_at OR NEW.verified_by IS DISTINCT FROM OLD.verified_by) THEN
    RAISE EXCEPTION 'Only Outrun staff can verify creators';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER talent_verification_guard BEFORE UPDATE ON public.talent_profiles FOR EACH ROW EXECUTE FUNCTION public.protect_talent_verification();

ALTER TABLE public.talent_jobs
  ADD COLUMN payment_method text NOT NULL DEFAULT 'USD',
  ADD COLUMN minimum_budget numeric NOT NULL DEFAULT 5,
  ADD COLUMN tools text[] NOT NULL DEFAULT '{}',
  ADD COLUMN closed_at timestamptz;

CREATE FUNCTION public.validate_talent_job()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF NEW.payment_method NOT IN ('USD','Robux','DevEx','Percentage') THEN RAISE EXCEPTION 'Choose an exact payment method'; END IF;
  IF NEW.payment_method IN ('USD','DevEx') AND NEW.minimum_budget < 5 THEN RAISE EXCEPTION 'Minimum budget is 5 USD'; END IF;
  IF NEW.payment_method='Robux' AND NEW.minimum_budget < 100 THEN RAISE EXCEPTION 'Minimum budget is 100 Robux'; END IF;
  IF NEW.payment_method='Percentage' AND (NEW.minimum_budget < 1 OR NEW.minimum_budget > 100) THEN RAISE EXCEPTION 'Revenue share must be between 1 and 100 percent'; END IF;
  IF NEW.status='closed' AND NEW.closed_at IS NULL THEN NEW.closed_at:=now(); END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER talent_job_payment_guard BEFORE INSERT OR UPDATE ON public.talent_jobs FOR EACH ROW EXECUTE FUNCTION public.validate_talent_job();

ALTER TABLE public.talent_applications ADD COLUMN rate text;

CREATE TABLE public.talent_portfolio_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('roblox','video','model','audio','image','link')),
  title text NOT NULL,
  description text,
  media_path text,
  external_url text,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (media_path IS NOT NULL OR external_url IS NOT NULL)
);
GRANT SELECT ON public.talent_portfolio_items TO anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.talent_portfolio_items TO authenticated;
GRANT ALL ON public.talent_portfolio_items TO service_role;
ALTER TABLE public.talent_portfolio_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Portfolios are public" ON public.talent_portfolio_items FOR SELECT TO anon,authenticated USING (true);
CREATE POLICY "Creators add portfolio work" ON public.talent_portfolio_items FOR INSERT TO authenticated WITH CHECK (user_id=auth.uid() AND EXISTS(SELECT 1 FROM public.talent_profiles p WHERE p.user_id=auth.uid()));
CREATE POLICY "Creators edit portfolio work" ON public.talent_portfolio_items FOR UPDATE TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());
CREATE POLICY "Creators remove portfolio work" ON public.talent_portfolio_items FOR DELETE TO authenticated USING(user_id=auth.uid());

CREATE TABLE public.talent_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.talent_jobs(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL,
  studio_id uuid NOT NULL,
  rating integer NOT NULL CHECK(rating BETWEEN 1 AND 5),
  pays_on_time boolean NOT NULL,
  communication integer NOT NULL CHECK(communication BETWEEN 1 AND 5),
  comment text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(job_id,reviewer_id,studio_id)
);
GRANT SELECT ON public.talent_reviews TO anon,authenticated;
GRANT ALL ON public.talent_reviews TO service_role;
ALTER TABLE public.talent_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Studio reviews are public" ON public.talent_reviews FOR SELECT TO anon,authenticated USING(true);

CREATE FUNCTION public.submit_studio_review(_job_id uuid,_rating integer,_pays_on_time boolean,_communication integer,_comment text)
RETURNS public.talent_reviews LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _row public.talent_reviews; _studio uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF length(trim(_comment)) NOT BETWEEN 10 AND 2000 THEN RAISE EXCEPTION 'Review must be 10–2000 characters'; END IF;
  SELECT owner_id INTO _studio FROM public.talent_jobs j WHERE j.id=_job_id AND j.status='closed'
    AND EXISTS(SELECT 1 FROM public.talent_applications a WHERE a.job_id=j.id AND a.applicant_id=auth.uid() AND a.status='hired');
  IF _studio IS NULL THEN RAISE EXCEPTION 'Reviews open after your hired job is closed'; END IF;
  INSERT INTO public.talent_reviews(job_id,reviewer_id,studio_id,rating,pays_on_time,communication,comment)
  VALUES(_job_id,auth.uid(),_studio,_rating,_pays_on_time,_communication,trim(_comment)) RETURNING * INTO _row;
  RETURN _row;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_studio_review(uuid,integer,boolean,integer,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.submit_studio_review(uuid,integer,boolean,integer,text) TO authenticated,service_role;

CREATE POLICY "Creators upload own talent media" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK(bucket_id='talent-media' AND (storage.foldername(name))[1]=auth.uid()::text);
CREATE POLICY "Creators update own talent media" ON storage.objects FOR UPDATE TO authenticated
  USING(bucket_id='talent-media' AND (storage.foldername(name))[1]=auth.uid()::text)
  WITH CHECK(bucket_id='talent-media' AND (storage.foldername(name))[1]=auth.uid()::text);
CREATE POLICY "Creators remove own talent media" ON storage.objects FOR DELETE TO authenticated
  USING(bucket_id='talent-media' AND (storage.foldername(name))[1]=auth.uid()::text);
