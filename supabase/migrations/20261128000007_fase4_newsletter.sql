-- Newsletter (Fase 4, corte A): suscriptores con doble opt-in y baja en un clic.
-- Idempotente: se puede reaplicar sin duplicar tabla, políticas ni funciones.

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  locale text not null check (locale in ('es', 'en')),
  status text not null check (status in ('pending', 'confirmed', 'unsubscribed')),
  confirm_token uuid not null default gen_random_uuid(),
  unsubscribe_token uuid not null default gen_random_uuid(),
  source text not null check (source in ('home', 'footer')),
  consent_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  unique (email),
  unique (confirm_token),
  unique (unsubscribe_token)
);

alter table public.newsletter_subscribers enable row level security;

drop policy if exists "Suscriptores: lectura admin" on public.newsletter_subscribers;
create policy "Suscriptores: lectura admin" on public.newsletter_subscribers
  for select to authenticated using (public.is_admin());

-- La tabla no concede escritura pública: el alta pasa por la función de abajo,
-- que normaliza el email y devuelve los tokens al servidor (RLS impide leerlos
-- directamente con anon).
create or replace function public.newsletter_subscribe(
  p_email text,
  p_locale text,
  p_source text
)
returns table(id uuid, confirm_token uuid, unsubscribe_token uuid, send_confirmation boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(p_email));
  v_row public.newsletter_subscribers%rowtype;
begin
  select * into v_row from public.newsletter_subscribers where email = v_email;

  -- Alta nueva o reactivación de una baja: send_confirmation = true.
  if not found then
    insert into public.newsletter_subscribers (email, locale, status, source)
    values (v_email, p_locale, 'pending', p_source)
    returning * into v_row;

    return query select v_row.id, v_row.confirm_token, v_row.unsubscribe_token, true;
    return;
  end if;

  if v_row.status = 'confirmed' then
    return query select v_row.id, v_row.confirm_token, v_row.unsubscribe_token, false;
    return;
  end if;

  if v_row.status = 'unsubscribed' then
    update public.newsletter_subscribers
       set status = 'pending',
           confirm_token = gen_random_uuid(),
           consent_at = now(),
           confirmed_at = null,
           unsubscribed_at = null
     where id = v_row.id
    returning * into v_row;

    return query select v_row.id, v_row.confirm_token, v_row.unsubscribe_token, true;
    return;
  end if;

  -- Ya pendiente: no regenerar tokens ni reenviar correo.
  return query select v_row.id, v_row.confirm_token, v_row.unsubscribe_token, false;
end;
$$;

create or replace function public.newsletter_confirm(p_token uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  select status into v_status from public.newsletter_subscribers where confirm_token = p_token;
  if not found then
    return 'not_found';
  end if;

  if v_status = 'pending' then
    update public.newsletter_subscribers
       set status = 'confirmed',
           confirmed_at = now()
     where confirm_token = p_token;
    return 'confirmed';
  end if;

  -- Confirmaciones repetidas y bajas no se reactivan.
  return v_status;
end;
$$;

create or replace function public.newsletter_unsubscribe(p_token uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  select status into v_status from public.newsletter_subscribers where unsubscribe_token = p_token;
  if not found then
    return 'not_found';
  end if;

  -- Idempotente: repetir la baja mantiene el mismo estado y la misma fecha.
  if v_status <> 'unsubscribed' then
    update public.newsletter_subscribers
       set status = 'unsubscribed',
           unsubscribed_at = now()
     where unsubscribe_token = p_token;
  end if;

  return 'unsubscribed';
end;
$$;

-- El alta devuelve tokens al servidor: solo service_role puede invocarla.
-- Los RPC de confirmación/baja siguen siendo públicos porque solo consumen tokens.
revoke execute on function public.newsletter_subscribe(text, text, text) from anon, authenticated;
grant execute on function public.newsletter_subscribe(text, text, text) to service_role;
grant execute on function public.newsletter_confirm(uuid) to anon, authenticated;
grant execute on function public.newsletter_unsubscribe(uuid) to anon, authenticated;
grant select on public.newsletter_subscribers to authenticated;
