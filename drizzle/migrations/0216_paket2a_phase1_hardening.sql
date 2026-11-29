DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['permission_catalog','role_permission_grants','staff_location_assignments','permission_overrides','staff_account_flags','permission_audit_log'] LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated, service_role', t);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t);
  END LOOP;
END $$;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.permission_catalog, public.role_permission_grants, public.staff_location_assignments, public.permission_overrides, public.staff_account_flags TO service_role;
GRANT SELECT, INSERT ON public.permission_audit_log TO service_role;

ALTER TABLE public.permission_audit_log ADD COLUMN IF NOT EXISTS db_role text;

CREATE OR REPLACE FUNCTION public.log_permission_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  INSERT INTO public.permission_audit_log(table_name, operation, actor_user_id, db_role, old_row, new_row)
  VALUES (TG_TABLE_NAME, TG_OP, auth.uid(), session_user::text,
    CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END,
    CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END);
  RETURN COALESCE(NEW, OLD);
END $$;
REVOKE EXECUTE ON FUNCTION public.log_permission_change() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.block_permission_audit_change() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN RAISE EXCEPTION '% is protected against %', TG_TABLE_NAME, TG_OP; END $$;
REVOKE EXECUTE ON FUNCTION public.block_permission_audit_change() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['permission_catalog','role_permission_grants','staff_location_assignments','permission_overrides','staff_account_flags','permission_audit_log'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', 'block_truncate_'||t, t);
    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.block_permission_audit_change()', 'block_truncate_'||t, t);
  END LOOP;
END $$;

DROP TRIGGER IF EXISTS audit_permission_catalog ON public.permission_catalog;
CREATE TRIGGER audit_permission_catalog AFTER INSERT OR UPDATE OR DELETE ON public.permission_catalog FOR EACH ROW EXECUTE FUNCTION public.log_permission_change();
DROP TRIGGER IF EXISTS audit_user_roles_permissions ON public.user_roles;
CREATE TRIGGER audit_user_roles_permissions AFTER INSERT OR UPDATE OR DELETE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.log_permission_change();

ALTER TABLE public.role_permission_grants ADD CONSTRAINT role_permission_grants_amount_nonneg CHECK (amount_limit IS NULL OR amount_limit >= 0);
ALTER TABLE public.permission_overrides ADD CONSTRAINT permission_overrides_amount_nonneg CHECK (amount_limit IS NULL OR amount_limit >= 0);
CREATE UNIQUE INDEX IF NOT EXISTS permission_overrides_one_active ON public.permission_overrides(user_id, permission_key, effect, coalesce(location,'*')) WHERE revoked_at IS NULL;

DO $$
DECLARE bad int;
BEGIN
  SELECT count(*) INTO bad FROM (
    SELECT user_id FROM public.staff_location_assignments GROUP BY user_id
    HAVING count(*) = 3 AND NOT bool_or(is_home)
  ) x WHERE user_id <> '8bce308b-f2c8-4c07-b903-16719a2aeffc'::uuid;
  IF bad > 0 THEN RAISE EXCEPTION 'Unapproved multi-location backfill found for % users', bad; END IF;
END $$;