UPDATE public.permission_catalog SET admin_only = false WHERE key = 'cms.publish';
INSERT INTO public.role_permission_grants(role, permission_key, amount_limit) VALUES
 ('niederlassungsleiter','cms.edit',NULL),('niederlassungsleiter','cms.publish',NULL)
ON CONFLICT (role, permission_key) DO NOTHING;