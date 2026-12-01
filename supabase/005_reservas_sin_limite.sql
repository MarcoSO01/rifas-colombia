-- =====================================================================
-- Iñistare Sorteos · v5: reservas SIN LÍMITE DE TIEMPO (opcional por rifa)
-- Ejecutar en Supabase → SQL Editor, después de 004.
--
-- Si en la rifa pones 0 minutos, la reserva no se vence sola:
-- los números quedan apartados hasta que tú apruebes o rechaces la compra.
-- =====================================================================

-- 1. Permitir 0 (= sin límite) en los minutos de reserva
alter table public.raffles drop constraint if exists raffles_hold_minutes_check;
alter table public.raffles drop constraint if exists raffles_verification_minutes_check;
alter table public.raffles add constraint raffles_hold_minutes_check
  check (hold_minutes = 0 or hold_minutes between 5 and 43200);
alter table public.raffles add constraint raffles_verification_minutes_check
  check (verification_minutes = 0 or verification_minutes between 15 and 43200);

-- 2. Compra de invitado: con 0 minutos la reserva queda sin vencimiento
--    (release_expired_holds ya ignora las que no tienen fecha de vencimiento)
create or replace function public.create_guest_order(
  p_raffle_id         uuid,
  p_numbers           int[],
  p_method            public.pay_method,
  p_plan              public.pay_plan,
  p_amount_declared   numeric,
  p_receipt_path      text,
  p_buyer_name        text,
  p_buyer_national_id text,
  p_buyer_phone       text
)
returns public.transactions
language plpgsql security definer set search_path = public
as $$
declare
  v_raffle    public.raffles;
  v_numbers   int[];
  v_count     int;
  v_available int;
  v_total     numeric;
  v_declared  numeric;
  v_minutes   int;
  v_name      text := trim(regexp_replace(coalesce(p_buyer_name, ''), '\s+', ' ', 'g'));
  v_id        text := upper(regexp_replace(coalesce(p_buyer_national_id, ''), '[^0-9A-Za-z]', '', 'g'));
  v_phone     text := regexp_replace(coalesce(p_buyer_phone, ''), '\D', '', 'g');
  v_tx        public.transactions;
begin
  if length(v_phone) = 12 and v_phone like '57%' then v_phone := substr(v_phone, 3); end if;
  if length(v_name) < 5 or v_name !~ '\s' then raise exception 'INVALID_BUYER_NAME'; end if;
  if v_id !~ '^[0-9A-Z]{5,15}$' then raise exception 'INVALID_BUYER_ID'; end if;
  if v_phone !~ '^3[0-9]{9}$' then raise exception 'INVALID_BUYER_PHONE'; end if;

  select * into v_raffle from public.raffles where id = p_raffle_id;
  if not found or v_raffle.status <> 'published' then raise exception 'RAFFLE_NOT_AVAILABLE'; end if;
  if v_raffle.draw_date is not null and v_raffle.draw_date <= now() then raise exception 'RAFFLE_CLOSED'; end if;

  select coalesce(array_agg(distinct n order by n), '{}') into v_numbers
    from unnest(p_numbers) n where n is not null;
  v_count := coalesce(array_length(v_numbers, 1), 0);
  if v_count = 0 then raise exception 'NO_NUMBERS'; end if;
  if v_count > v_raffle.max_numbers_per_order then raise exception 'TOO_MANY_NUMBERS'; end if;

  if p_method <> 'cash' and p_receipt_path is null then raise exception 'RECEIPT_REQUIRED'; end if;
  if p_receipt_path is not null and p_receipt_path not like 'guest/%' then raise exception 'INVALID_RECEIPT'; end if;

  -- Anti-acaparamiento: máx. 3 reservas pendientes por celular o cédula en la misma rifa
  if (select count(*) from public.transactions
       where raffle_id = p_raffle_id and status = 'pending'
         and (buyer_phone = v_phone or buyer_national_id = v_id)) >= 3 then
    raise exception 'TOO_MANY_PENDING';
  end if;

  perform public.release_expired_holds();

  perform 1 from public.tickets
    where raffle_id = p_raffle_id and number = any (v_numbers)
    order by number
    for update;

  select count(*) into v_available from public.tickets
   where raffle_id = p_raffle_id and number = any (v_numbers) and status = 'available';
  if v_available <> v_count then raise exception 'NUMBERS_TAKEN'; end if;

  v_total := v_raffle.ticket_price * v_count;
  if p_plan = 'partial' then
    v_declared := coalesce(p_amount_declared, 0);
    if v_declared <= 0 or v_declared >= v_total then raise exception 'INVALID_PARTIAL_AMOUNT'; end if;
    if v_declared < ceil(v_total * v_raffle.min_partial_percent / 100.0) then raise exception 'PARTIAL_TOO_LOW'; end if;
  else
    v_declared := v_total;
  end if;

  v_minutes := case when p_receipt_path is not null then v_raffle.verification_minutes else v_raffle.hold_minutes end;

  insert into public.transactions (
    raffle_id, user_id, numbers, method, plan, amount_total, amount_declared,
    receipt_path, status, expires_at, buyer_name, buyer_national_id, buyer_phone
  ) values (
    p_raffle_id, null, v_numbers, p_method, p_plan, v_total, v_declared,
    p_receipt_path, 'pending',
    case when v_minutes > 0 then now() + make_interval(mins => v_minutes) end,  -- 0 = sin límite
    v_name, v_id, v_phone
  ) returning * into v_tx;

  update public.tickets
     set status = 'pending', transaction_id = v_tx.id, held_until = v_tx.expires_at, updated_at = now()
   where raffle_id = p_raffle_id and number = any (v_numbers);

  return v_tx;
end $$;

revoke execute on function public.create_guest_order(uuid, int[], public.pay_method, public.pay_plan, numeric, text, text, text, text) from public, anon, authenticated;
grant execute on function public.create_guest_order(uuid, int[], public.pay_method, public.pay_plan, numeric, text, text, text, text) to service_role;
