-- =====================================================================
-- Iñistare Sorteos · v6: registro de actividad sospechosa
-- Ejecutar en Supabase → SQL Editor, después de 005.
-- Solo AGREGA cosas (no borra ni cambia datos existentes).
-- Si Supabase avisa "Potential issue detected / RLS", elige "Run and enable RLS"
-- (aquí sí se crea una tabla y ya trae RLS activado).
-- =====================================================================

-- 1. Tabla de eventos (sin contraseñas, tokens ni archivos)
create table if not exists public.security_events (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  event      text not null check (event in (
               'csrf_blocked', 'admin_denied', 'rate_limited', 'validation_failed',
               'invalid_file', 'login_failed', 'login_ok', 'role_changed')),
  ip         text,
  user_id    uuid,
  path       text,
  detail     jsonb not null default '{}'::jsonb
);
create index if not exists security_events_created_idx on public.security_events (created_at desc);
create index if not exists security_events_event_idx   on public.security_events (event, created_at desc);

-- 2. RLS: solo el administrador puede LEER; escribir solo el servidor (service_role)
alter table public.security_events enable row level security;
revoke all on public.security_events from anon, authenticated;
grant select on public.security_events to authenticated;
drop policy if exists security_events_admin_read on public.security_events;
create policy security_events_admin_read on public.security_events
  for select to authenticated using (public.is_admin());

-- 3. Auditoría: cada cambio de rol (user ↔ admin) queda registrado
create or replace function public.log_role_change()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    insert into public.security_events (event, user_id, path, detail)
    values ('role_changed', new.id, 'public.users',
            jsonb_build_object('from', old.role, 'to', new.role, 'email', new.email,
                               'changed_by', coalesce(auth.uid()::text, 'sql_editor')));
  end if;
  return new;
end $$;
revoke execute on function public.log_role_change() from public, anon, authenticated;

drop trigger if exists users_log_role_change on public.users;
create trigger users_log_role_change
  after update of role on public.users
  for each row execute function public.log_role_change();

-- 4. Limpieza automática: se guardan 90 días (datos personales: IP)
do $$
begin
  perform cron.unschedule('limpiar-security-events');
exception when others then null;
end $$;
do $$
begin
  perform cron.schedule('limpiar-security-events', '15 3 * * *',
    $q$ delete from public.security_events where created_at < now() - interval '90 days' $q$);
exception when others then
  raise notice 'pg_cron no disponible: borra eventos viejos a mano de vez en cuando';
end $$;
