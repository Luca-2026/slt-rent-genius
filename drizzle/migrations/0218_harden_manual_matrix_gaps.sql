REVOKE EXECUTE ON FUNCTION public.ensure_repair_list(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_authorized_person_limit(_user_id uuid)
 RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT COALESCE(ap.max_rental_value, 0)
  FROM public.b2b_authorized_persons ap
  WHERE ap.user_id = _user_id
    AND ap.is_active = true
    AND (_user_id = auth.uid() OR auth.role() = 'service_role' OR public.has_role(auth.uid(), 'admin'))
  LIMIT 1
$function$;

CREATE OR REPLACE FUNCTION public.get_b2b_profile_id_for_user(_user_id uuid)
 RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT id FROM public.b2b_profiles
  WHERE user_id = _user_id
    AND (_user_id = auth.uid() OR auth.role() = 'service_role' OR public.has_role(auth.uid(), 'admin'))
  LIMIT 1
$function$;

CREATE OR REPLACE FUNCTION public.guard_project_request_customer_fields()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR auth.role() = 'service_role' OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'new';
    NEW.internal_notes := NULL;
  ELSIF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.internal_notes IS DISTINCT FROM OLD.internal_notes
     OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Status und interne Notizen sind nur durch SLT Rental änderbar' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $function$;
REVOKE EXECUTE ON FUNCTION public.guard_project_request_customer_fields() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_project_request_customer_fields ON public.project_requests;
CREATE TRIGGER guard_project_request_customer_fields BEFORE INSERT OR UPDATE ON public.project_requests
  FOR EACH ROW EXECUTE FUNCTION public.guard_project_request_customer_fields();

CREATE OR REPLACE FUNCTION public.guard_admin_message_customer_update()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR auth.role() = 'service_role' OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.b2b_profile_id IS DISTINCT FROM OLD.b2b_profile_id
     OR NEW.sender_user_id IS DISTINCT FROM OLD.sender_user_id OR NEW.sender_name IS DISTINCT FROM OLD.sender_name
     OR NEW.subject IS DISTINCT FROM OLD.subject OR NEW.body IS DISTINCT FROM OLD.body
     OR NEW.email_sent IS DISTINCT FROM OLD.email_sent OR NEW.email_sent_at IS DISTINCT FROM OLD.email_sent_at
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Nur der Gelesen-Status ist änderbar' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $function$;
REVOKE EXECUTE ON FUNCTION public.guard_admin_message_customer_update() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_admin_message_customer_update ON public.b2b_admin_messages;
CREATE TRIGGER guard_admin_message_customer_update BEFORE UPDATE ON public.b2b_admin_messages
  FOR EACH ROW EXECUTE FUNCTION public.guard_admin_message_customer_update();