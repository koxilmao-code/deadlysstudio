ALTER TABLE public.talent_applications DROP CONSTRAINT talent_applications_status_check;
ALTER TABLE public.talent_applications ADD CONSTRAINT talent_applications_status_check CHECK(status IN ('pending','shortlisted','declined','hired'));
CREATE OR REPLACE FUNCTION public.validate_talent_profile() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF length(trim(NEW.headline)) NOT BETWEEN 3 AND 120 OR cardinality(NEW.skills) NOT BETWEEN 1 AND 8 OR cardinality(NEW.tools)>12 OR length(coalesce(NEW.rate,''))>100 THEN RAISE EXCEPTION 'Invalid creator details'; END IF;
 IF NEW.contact_method IS NULL OR length(coalesce(NEW.contact_value,'')) NOT BETWEEN 2 AND 500 THEN RAISE EXCEPTION 'Choose a contact method'; END IF;
 IF NEW.contact_method='discord' AND NEW.contact_value !~ '^[A-Za-z0-9_.]{2,32}$' THEN RAISE EXCEPTION 'Enter your Discord username'; END IF;
 IF NEW.contact_method='email' AND NEW.contact_value !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'Enter a valid email'; END IF;
 IF NEW.contact_method IN ('website','x') AND NEW.contact_value !~ '^https://[^[:space:]]+$' THEN RAISE EXCEPTION 'Use an HTTPS contact link'; END IF;
 IF NEW.contact_method='x' AND NEW.contact_value !~ '^https://(www\.)?(x\.com|twitter\.com)/[^[:space:]]+$' THEN RAISE EXCEPTION 'Use an X profile link'; END IF;
 IF coalesce(NEW.portfolio_url,'')<>'' AND NEW.portfolio_url !~ '^https://[^[:space:]]+$' THEN RAISE EXCEPTION 'Use an HTTPS portfolio link'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER talent_profile_validation BEFORE INSERT OR UPDATE ON public.talent_profiles FOR EACH ROW EXECUTE FUNCTION public.validate_talent_profile();
CREATE OR REPLACE FUNCTION public.validate_talent_job() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF length(trim(NEW.studio_name)) NOT BETWEEN 2 AND 100 OR length(trim(NEW.title)) NOT BETWEEN 3 AND 120 OR length(trim(NEW.role)) NOT BETWEEN 2 AND 80 OR length(trim(NEW.description)) NOT BETWEEN 20 AND 5000 OR cardinality(NEW.tools)>12 THEN RAISE EXCEPTION 'Provide complete job details'; END IF;
 IF NEW.minimum_budget='NaN'::numeric OR NEW.minimum_budget>1000000 THEN RAISE EXCEPTION 'Invalid budget'; END IF;
 IF NEW.payment_method NOT IN ('USD','Robux','DevEx','Percentage') THEN RAISE EXCEPTION 'Choose an exact payment method'; END IF;
 IF NEW.payment_method IN ('USD','DevEx') AND NEW.minimum_budget<5 THEN RAISE EXCEPTION 'Minimum budget is 5 USD'; END IF;
 IF NEW.payment_method='Robux' AND NEW.minimum_budget<100 THEN RAISE EXCEPTION 'Minimum budget is 100 Robux'; END IF;
 IF NEW.payment_method='Percentage' AND (NEW.minimum_budget<1 OR NEW.minimum_budget>100) THEN RAISE EXCEPTION 'Revenue share must be 1–100 percent'; END IF;
 IF NEW.status='closed' AND NEW.closed_at IS NULL THEN NEW.closed_at:=now(); END IF;
 RETURN NEW;
END $$;