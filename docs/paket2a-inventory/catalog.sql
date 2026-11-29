\pset format csv
\o policies.csv
select schemaname, tablename, policyname, cmd, array_to_string(roles,' ') roles, regexp_replace(coalesce(qual,''),'\s+',' ','g') qual, regexp_replace(coalesce(with_check,''),'\s+',' ','g') with_check,
 case when (coalesce(qual,'')||coalesce(with_check,'')) ~ 'is_super_admin|has_role\(auth.uid\(\), .admin' then 'admin'
      when (coalesce(qual,'')||coalesce(with_check,'')) ~ 'niederlassungsleiter|revenue_scope' then 'nl'
      when (coalesce(qual,'')||coalesce(with_check,'')) ~ 'can_edit_operations' then 'operations'
      when (coalesce(qual,'')||coalesce(with_check,'')) ~ 'is_staff_member' then 'staff_any'
      when (coalesce(qual,'')||coalesce(with_check,'')) ~ 'auth.uid\(\)' then 'owner_or_b2b'
      when coalesce(qual,'') in ('true','') and 'anon' = any(roles) then 'public'
      else 'review' end access_class
from pg_policies where schemaname in ('public','storage') order by 1,2,3;
\o definer_functions.csv
select p.proname, pg_get_function_identity_arguments(p.oid) args, has_function_privilege('anon',p.oid,'execute') anon_exec, has_function_privilege('authenticated',p.oid,'execute') auth_exec,
 (p.prosrc ~ 'auth.uid\(\)') uses_auth_uid, (p.prosrc ~ 'has_role|is_super_admin|can_edit_operations|is_staff_member|can_manage|can_issue|can_approve|revenue_scope|finance') has_role_check,
 exists(select 1 from pg_trigger t where t.tgfoid=p.oid) is_trigger_fn, md5(p.prosrc) src_md5
from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosecdef order by 1,2;
\o triggers.csv
select c.relname tbl, t.tgname, p.proname fn, p.prosecdef definer from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace join pg_proc p on p.oid=t.tgfoid where n.nspname='public' and not t.tgisinternal order by 1,2;
\o views.csv
select viewname, (select coalesce(array_to_string(reloptions,' '),'') from pg_class where relname=viewname and relnamespace='public'::regnamespace) options from pg_views where schemaname='public';
\o tables.csv
select c.relname, c.relrowsecurity rls, (select count(*) from pg_policies p where p.schemaname='public' and p.tablename=c.relname) policies, has_table_privilege('anon',c.oid,'select') anon_select, has_table_privilege('authenticated',c.oid,'insert') auth_insert from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' order by 1;
\o cron.csv
select jobname, schedule, left(regexp_replace(command,'(x-cron-secret[^,]*)','[secret]','g'),160) command from cron.job order by 1;
\o
