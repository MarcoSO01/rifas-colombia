-- =====================================================================
-- Iñistare Sorteos · v7: privacidad (Ley 1581 de 2012)
--   · Registro de consentimientos (qué versión aceptó cada comprador y cuándo)
--   · Solicitudes de los titulares (consultar, corregir, eliminar, revocar)
--   · Lista de bajas de recordatorios por WhatsApp
--   · Anonimización de un comprador y limpieza automática de mensajes viejos
--
-- Ejecutar en Supabase → SQL Editor, DESPUÉS de 006. Re-ejecutable.
-- Esta migración solo AGREGA tablas y funciones: no borra datos existentes,
-- salvo la limpieza programada de mensajes de WhatsApp con más de 90 días.
-- Si Supabase muestra el aviso de RLS, elige "Run and enable RLS".
-- =====================================================================

-- 1. Consentimientos -----------------------------------------------------
create table if not exists public.consent_records (
  id             bigint generated always as identity primary key,
  created_at     timestamptz not null default now(),
  transaction_id uuid references public.transactions (id) on delete set null,
  subject_hash   text not null,             -- hash(cédula + celular): no se guarda el dato en claro
  purpose        text not null check (purpose in ('terms', 'privacy', 'adult', 'remember_device', 'whatsapp_reminders')),
  granted        boolean not null,
  doc_version    text not null,
  source         text not null default 'checkout' check (source in ('checkout', 'privacy_center', 'admin'))
);
create index if not exists consent_records_subject_idx on public.consent_records (subject_hash, created_at desc);
create index if not exists consent_records_tx_idx on public.consent_records (transaction_id);

-- 2. Solicitudes de los titulares (derechos ARCO / Ley 1581 arts. 14 y 15) --
create table if not exists public.data_requests (
  id           bigint generated always as identity primary key,
  created_at   timestamptz not null default now(),
  kind         text not null check (kind in ('query', 'correct', 'delete', 'revoke', 'complaint')),
  national_id  text not null,
  phone        text not null,
  message      text,
  status       text not null default 'open' check (status in ('open', 'done', 'rejected')),
  resolved_at  timestamptz,
  admin_note   text
);
create index if not exists data_requests_status_idx on public.data_requests (status, created_at desc);

-- 3. Bajas de recordatorios por WhatsApp --------------------------------
create table if not exists public.whatsapp_optouts (
  phone      text primary key,
  created_at timestamptz not null default now(),
  source     text not null default 'privacy_center'
);

-- 4. RLS: el público no ve nada; el admin lee y gestiona; el servidor escribe
alter table public.consent_records  enable row level security;
alter table public.data_requests    enable row level security;
alter table public.whatsapp_optouts enable row level security;
revoke all on public.consent_records, public.data_requests, public.whatsapp_optouts from anon, authenticated;
grant select on public.consent_records, public.whatsapp_optouts to authenticated;
grant select, update on public.data_requests to authenticated;

drop policy if exists consent_admin_read on public.consent_records;
create policy consent_admin_read on public.consent_records for select to authenticated using (public.is_admin());
drop policy if exists data_requests_admin_read on public.data_requests;
create policy data_requests_admin_read on public.data_requests for select to authenticated using (public.is_admin());
drop policy if exists data_requests_admin_update on public.data_requests;
create policy data_requests_admin_update on public.data_requests for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists optouts_admin_read on public.whatsapp_optouts;
create policy optouts_admin_read on public.whatsapp_optouts for select to authenticated using (public.is_admin());

-- 5. Anonimizar a un comprador (solo admin) -----------------------------
--    · Anonimiza sus compras ya cerradas (rechazadas, vencidas o de rifas finalizadas).
--    · NO toca compras activas: primero hay que rechazarlas o esperar el sorteo.
--    · Devuelve las rutas de comprobantes para que el servidor borre los archivos.
create or replace function public.admin_anonymize_buyer(p_national_id text, p_phone text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_id      text := upper(regexp_replace(coalesce(p_national_id, ''), '[^0-9A-Za-z]', '', 'g'));
  v_phone   text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_paths   text[];
  v_done    int;
  v_active  int;
begin
  perform public.assert_admin();
  if length(v_phone) = 12 and v_phone like '57%' then v_phone := substr(v_phone, 3); end if;
  if v_id = '' or v_phone = '' then raise exception 'INVALID_REQUEST'; end if;

  select count(*) into v_active
    from public.transactions t join public.raffles r on r.id = t.raffle_id
   where t.buyer_national_id = v_id and t.buyer_phone = v_phone
     and t.status in ('pending', 'partial', 'approved') and r.status <> 'finished';

  select coalesce(array_agg(t.receipt_path) filter (where t.receipt_path is not null), '{}')
    into v_paths
    from public.transactions t join public.raffles r on r.id = t.raffle_id
   where t.buyer_national_id = v_id and t.buyer_phone = v_phone
     and (t.status in ('rejected', 'expired') or r.status = 'finished');

  update public.transactions t
     set buyer_name = 'Titular anonimizado', buyer_national_id = null, buyer_phone = null,
         buyer_email = null, receipt_path = null,
         admin_note = coalesce(t.admin_note || ' · ', '') || 'Datos anonimizados a solicitud del titular ' || to_char(now(), 'YYYY-MM-DD')
    from public.raffles r
   where r.id = t.raffle_id and t.buyer_national_id = v_id and t.buyer_phone = v_phone
     and (t.status in ('rejected', 'expired') or r.status = 'finished');
  get diagnostics v_done = row_count;

  delete from public.whatsapp_outbox where regexp_replace(phone, '\D', '', 'g') in (v_phone, '57' || v_phone) and status <> 'sending';
  delete from public.notifications where regexp_replace(coalesce(phone, ''), '\D', '', 'g') in (v_phone, '57' || v_phone);

  return jsonb_build_object('anonymized', v_done, 'active_kept', v_active, 'receipt_paths', to_jsonb(v_paths));
end $$;
revoke execute on function public.admin_anonymize_buyer(text, text) from public, anon;
grant execute on function public.admin_anonymize_buyer(text, text) to authenticated;

-- 6. Limpieza automática: mensajes de WhatsApp de más de 90 días ---------
do $$
begin
  perform cron.unschedule('limpiar-mensajes-whatsapp');
exception when others then null;
end $$;
do $$
begin
  perform cron.schedule('limpiar-mensajes-whatsapp', '30 3 * * *', $q$
    delete from public.whatsapp_outbox where created_at < now() - interval '90 days' and status <> 'sending';
    delete from public.notifications  where created_at < now() - interval '90 days';
  $q$);
exception when others then
  raise notice 'pg_cron no disponible: limpia los mensajes viejos a mano';
end $$;

-- 7. (OPCIONAL · BORRA DATOS · NO SE EJECUTA SOLO)
--    La página /perfil de la versión 1 pedía fecha de nacimiento, cédula y
--    celular a quien iniciara sesión con Google. Ya no se usan para nada.
--    Si estás de acuerdo en borrarlos, quita los "--" de la línea de abajo y
--    ejecútala sola. Es irreversible.
-- update public.users set birth_date = null, national_id = null, phone = null;
