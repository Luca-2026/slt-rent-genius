CREATE TABLE public.permission_catalog (
  key text PRIMARY KEY,
  scope text NOT NULL CHECK (scope IN ('global','location','cash_register')),
  amount_limited boolean NOT NULL DEFAULT false,
  admin_only boolean NOT NULL DEFAULT false,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.role_permission_grants (
  role public.app_role NOT NULL,
  permission_key text NOT NULL REFERENCES public.permission_catalog(key) ON DELETE CASCADE,
  amount_limit numeric(12,2),
  PRIMARY KEY (role, permission_key)
);
CREATE INDEX role_permission_grants_key_idx ON public.role_permission_grants(permission_key);
CREATE TABLE public.staff_location_assignments (
  user_id uuid NOT NULL,
  location text NOT NULL CHECK (location IN ('krefeld','muelheim','bonn')),
  is_home boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  PRIMARY KEY (user_id, location)
);
CREATE UNIQUE INDEX staff_location_one_home ON public.staff_location_assignments(user_id) WHERE is_home;
CREATE TABLE public.permission_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  permission_key text NOT NULL REFERENCES public.permission_catalog(key) ON DELETE CASCADE,
  effect text NOT NULL CHECK (effect IN ('allow','deny')),
  location text CHECK (location IN ('krefeld','muelheim','bonn')),
  amount_limit numeric(12,2),
  reason text NOT NULL CHECK (length(btrim(reason)) > 0),
  granted_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
CREATE INDEX permission_overrides_user_idx ON public.permission_overrides(user_id, permission_key) WHERE revoked_at IS NULL;
CREATE INDEX permission_overrides_key_idx ON public.permission_overrides(permission_key);
CREATE TABLE public.staff_account_flags (
  user_id uuid PRIMARY KEY,
  is_test_account boolean NOT NULL DEFAULT false,
  note text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.permission_audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  table_name text NOT NULL,
  operation text NOT NULL,
  actor_user_id uuid,
  old_row jsonb,
  new_row jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX permission_audit_log_created_idx ON public.permission_audit_log(created_at);

GRANT SELECT ON public.permission_catalog, public.role_permission_grants, public.staff_location_assignments, public.permission_overrides, public.staff_account_flags, public.permission_audit_log TO authenticated;
GRANT ALL ON public.permission_catalog, public.role_permission_grants, public.staff_location_assignments, public.permission_overrides, public.staff_account_flags, public.permission_audit_log TO service_role;

ALTER TABLE public.permission_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permission_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_location_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permission_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_account_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permission_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff read permission catalog" ON public.permission_catalog FOR SELECT TO authenticated USING (public.is_staff_member(auth.uid()));
CREATE POLICY "Staff read role grants" ON public.role_permission_grants FOR SELECT TO authenticated USING (public.is_staff_member(auth.uid()));
CREATE POLICY "Own or admin read locations" ON public.staff_location_assignments FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Own or admin read overrides" ON public.permission_overrides FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admin read account flags" ON public.staff_account_flags FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admin read permission audit" ON public.permission_audit_log FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.log_permission_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.permission_audit_log(table_name, operation, actor_user_id, old_row, new_row)
  VALUES (TG_TABLE_NAME, TG_OP, auth.uid(),
    CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END,
    CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END);
  RETURN COALESCE(NEW, OLD);
END $$;
REVOKE EXECUTE ON FUNCTION public.log_permission_change() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.block_permission_audit_change() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN RAISE EXCEPTION 'permission_audit_log is append-only'; END $$;

CREATE TRIGGER permission_audit_immutable BEFORE UPDATE OR DELETE ON public.permission_audit_log FOR EACH ROW EXECUTE FUNCTION public.block_permission_audit_change();
CREATE TRIGGER audit_role_permission_grants AFTER INSERT OR UPDATE OR DELETE ON public.role_permission_grants FOR EACH ROW EXECUTE FUNCTION public.log_permission_change();
CREATE TRIGGER audit_staff_location_assignments AFTER INSERT OR UPDATE OR DELETE ON public.staff_location_assignments FOR EACH ROW EXECUTE FUNCTION public.log_permission_change();
CREATE TRIGGER audit_permission_overrides AFTER INSERT OR UPDATE OR DELETE ON public.permission_overrides FOR EACH ROW EXECUTE FUNCTION public.log_permission_change();
CREATE TRIGGER audit_staff_account_flags AFTER INSERT OR UPDATE OR DELETE ON public.staff_account_flags FOR EACH ROW EXECUTE FUNCTION public.log_permission_change();

INSERT INTO public.permission_catalog(key, scope, amount_limited, admin_only, description) VALUES
 ('rental.operate','location',false,false,'Vermietung, Übergabe/Rücknahme, Vertragsänderung, Storno'),
 ('sales.operate','location',false,false,'Verkauf'),
 ('customer.manage','location',false,false,'Kundenbetreuung'),
 ('invoice.manage','location',false,false,'Rechnungen und Korrekturen'),
 ('refund.entitled','location',false,false,'Nachgewiesene Erstattung Kaution/Miete/Gutschrift ohne Betragsgrenze'),
 ('refund.goodwill','location',true,false,'Kulanz je Vorgang, gegen Aufteilung geschützt'),
 ('cash.view','cash_register',false,false,'Zugeordnete Kasse einsehen'),
 ('accounting.correct','global',false,false,'Korrekturbuchungen, keine Löschung abgeschlossener Buchungen'),
 ('accounting.datev','global',false,false,'Kassenabgleich und DATEV'),
 ('credit_limit.decide','location',true,false,'Kreditlimit entscheiden'),
 ('credit_limit.request','location',false,false,'Kreditlimit beantragen'),
 ('b2b.approve','location',false,false,'B2B-Freischaltung'),
 ('credit_check.manage','location',false,false,'Bonitätsprüfung'),
 ('coupon.manual','location',false,false,'Manuelle Gutscheine'),
 ('location.change','location',false,false,'Standortwechsel eines Auftrags'),
 ('stock.correct','location',false,false,'Bestandskorrektur'),
 ('revenue.location','location',false,false,'Standortumsatz'),
 ('purchase_price.view','global',false,false,'Einkaufspreise und Margen'),
 ('cms.edit','global',false,false,'CMS- und Produktpflege'),
 ('cms.publish','global',false,true,'Veröffentlichung'),
 ('staff.manage','global',false,true,'Personal'),
 ('audit.view','global',false,true,'Audit-Protokoll'),
 ('permissions.manage','global',false,true,'Rollen- und Rechteverwaltung'),
 ('settings.manage','global',false,true,'System- und Zahlungseinstellungen'),
 ('customer.delete_final','global',false,true,'Endgültige Kundenlöschung'),
 ('return.without_protocol','global',false,true,'Rückgabe ohne Protokoll, nur Superadmin mit Begründung'),
 ('readonly.view','location',false,false,'Freigegebene Seiten lesen');

INSERT INTO public.role_permission_grants(role, permission_key, amount_limit)
SELECT 'admin', key, NULL FROM public.permission_catalog WHERE key <> 'return.without_protocol';
INSERT INTO public.role_permission_grants(role, permission_key, amount_limit) VALUES
 ('standort_mitarbeiter','rental.operate',NULL),('standort_mitarbeiter','sales.operate',NULL),
 ('standort_mitarbeiter','customer.manage',NULL),('standort_mitarbeiter','invoice.manage',NULL),
 ('standort_mitarbeiter','refund.entitled',NULL),('standort_mitarbeiter','cash.view',NULL),
 ('standort_mitarbeiter','credit_limit.request',NULL),
 ('niederlassungsleiter','rental.operate',NULL),('niederlassungsleiter','sales.operate',NULL),
 ('niederlassungsleiter','customer.manage',NULL),('niederlassungsleiter','invoice.manage',NULL),
 ('niederlassungsleiter','refund.entitled',NULL),('niederlassungsleiter','refund.goodwill',100.00),
 ('niederlassungsleiter','cash.view',NULL),('niederlassungsleiter','credit_limit.request',NULL),
 ('niederlassungsleiter','credit_limit.decide',2000.00),('niederlassungsleiter','credit_check.manage',NULL),
 ('niederlassungsleiter','revenue.location',NULL),
 ('buchhaltung','accounting.correct',NULL),('buchhaltung','accounting.datev',NULL),('buchhaltung','cash.view',NULL),
 ('readonly','readonly.view',NULL);

INSERT INTO public.staff_location_assignments(user_id, location, is_home)
SELECT user_id, location, true FROM public.staff_profiles
WHERE is_active AND user_id IS NOT NULL AND location IN ('krefeld','muelheim','bonn');

INSERT INTO public.staff_location_assignments(user_id, location, is_home)
SELECT sp.user_id, l.loc, false FROM public.staff_profiles sp
CROSS JOIN (VALUES ('krefeld'),('muelheim'),('bonn')) l(loc)
WHERE sp.is_active AND sp.user_id IS NOT NULL AND sp.location IS NULL
  AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = sp.user_id AND ur.role = 'standort_mitarbeiter');

INSERT INTO public.staff_account_flags(user_id, is_test_account, note)
SELECT ur.user_id, true, 'Admin-Testaccount laut Auftraggeber 29.11.2026'
FROM public.user_roles ur
WHERE ur.role = 'admin' AND NOT EXISTS (SELECT 1 FROM public.staff_profiles sp WHERE sp.user_id = ur.user_id AND sp.is_active);