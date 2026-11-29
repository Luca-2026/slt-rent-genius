CREATE DATABASE trg;
\c trg
CREATE SCHEMA auth;
CREATE TABLE ctx(uid uuid, role text, admin boolean);
INSERT INTO ctx VALUES ('00000000-0000-0000-0000-00000000000a','authenticated',false);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT uid FROM ctx$$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$SELECT role FROM ctx$$;
CREATE TYPE app_role AS ENUM('admin');
CREATE FUNCTION public.has_role(uuid, app_role) RETURNS boolean LANGUAGE sql AS $$SELECT admin FROM ctx$$;
CREATE TABLE project_requests(id serial, user_id uuid, status text DEFAULT 'new', internal_notes text, project_name text);
CREATE TABLE b2b_admin_messages(id uuid DEFAULT gen_random_uuid(), b2b_profile_id uuid, sender_user_id uuid, sender_name text, subject text, body text, read_at timestamptz, email_sent bool, email_sent_at timestamptz, created_at timestamptz DEFAULT now(), updated_at timestamptz);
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
  FOR EACH ROW EXECUTE FUNCTION public.guard_admin_message_customer_update();INSERT INTO project_requests(user_id,status,internal_notes,project_name) VALUES ('00000000-0000-0000-0000-00000000000a','approved','x','p');
SELECT 'T1 insert forced', status='new' AND internal_notes IS NULL FROM project_requests;
UPDATE project_requests SET project_name='q';
SELECT 'T2 own field edit ok', project_name='q' FROM project_requests;
DO $$BEGIN UPDATE project_requests SET status='approved'; RAISE EXCEPTION 'T3 FAIL'; EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'T3 status change denied: PASS'; END$$;
UPDATE ctx SET admin=true; UPDATE project_requests SET status='approved'; SELECT 'T4 admin status', status='approved' FROM project_requests; UPDATE ctx SET admin=false;
INSERT INTO b2b_admin_messages(subject,body) VALUES('s','b');
UPDATE b2b_admin_messages SET read_at=now(); SELECT 'T5 read_at ok', read_at IS NOT NULL FROM b2b_admin_messages;
DO $$BEGIN UPDATE b2b_admin_messages SET body='hack'; RAISE EXCEPTION 'T6 FAIL'; EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'T6 body change denied: PASS'; END$$;
DO $$BEGIN UPDATE b2b_admin_messages SET b2b_profile_id=gen_random_uuid(); RAISE EXCEPTION 'T7 FAIL'; EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'T7 reassignment denied: PASS'; END$$;
UPDATE ctx SET role='service_role'; UPDATE b2b_admin_messages SET email_sent=true; SELECT 'T8 service ok', email_sent FROM b2b_admin_messages;
