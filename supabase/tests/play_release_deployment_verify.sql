-- Read-only check for the bound Salonny project. No production user data.
with expected(signature, role_name) as (
  values
    ('public.set_mobile_push_device(uuid,uuid,text,text)', 'service_role'),
    ('public.claim_mobile_push(uuid,integer)', 'service_role'),
    ('public.resolve_mobile_push(uuid,jsonb)', 'service_role'),
    ('public.maintain_mobile_push()', 'service_role'),
    ('public.list_account_deletion_cases(boolean,integer)', 'authenticated'),
    ('public.start_account_deletion_case(uuid)', 'authenticated'),
    ('public.finish_account_deletion_case(uuid,uuid,boolean,boolean)', 'authenticated')
), routines as (
  select signature, role_name, to_regprocedure(signature) as oid from expected
)
select signature as check_name,
  oid is not null
    and coalesce(has_function_privilege(role_name, oid, 'EXECUTE'), false)
    and not coalesce(has_function_privilege('anon', oid, 'EXECUTE'), false)
    and (role_name <> 'service_role' or not coalesce(has_function_privilege('authenticated', oid, 'EXECUTE'), false)) as passed
from routines
union all
select expected_table, exists (select 1 from pg_class p where p.oid = to_regclass(expected_table) and p.relrowsecurity)
  and not coalesce(has_table_privilege('authenticated', to_regclass(expected_table), 'SELECT'), false)
from (values ('public.mobile_push_devices'), ('public.mobile_push_jobs'), ('public.account_deletion_cases')) tables(expected_table)
order by check_name;
