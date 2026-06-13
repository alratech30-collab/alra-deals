-- Restrict admin-console writes to users with role=admin.
-- Service role (pipeline edge functions) bypasses RLS.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.users
    where id = auth.uid() and role = 'admin'
  );
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'merchants', 'products', 'deals', 'notification_campaigns', 'ai_agents', 'agent_logs'
  ] loop
    execute format('drop policy if exists %I on public.%I;', t||'_insert', t);
    execute format('drop policy if exists %I on public.%I;', t||'_update', t);
    execute format('drop policy if exists %I on public.%I;', t||'_delete', t);
    execute format('drop policy if exists %I on public.%I;', t||'_admin_insert', t);
    execute format('drop policy if exists %I on public.%I;', t||'_admin_update', t);
    execute format('drop policy if exists %I on public.%I;', t||'_admin_delete', t);

    execute format(
      'create policy %I on public.%I for insert to authenticated with check (public.is_admin());',
      t||'_admin_insert', t
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin());',
      t||'_admin_update', t
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using (public.is_admin());',
      t||'_admin_delete', t
    );
  end loop;
end $$;

drop policy if exists deal_sources_admin_all on public.deal_sources;
create policy deal_sources_admin_all on public.deal_sources
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
