-- Kola objednávek (Saláty od Kašši).
-- Spustit celé najednou v Supabase → SQL Editor. Lze spustit opakovaně.
-- Aktuální kolo = kolo bez closed_at. Nové objednávky se do něj zařadí samy.

begin;

create table if not exists public.rounds (
  id         bigint generated always as identity primary key,
  number     int not null unique,
  started_at timestamptz not null default now(),
  closed_at  timestamptz
);
alter table public.rounds enable row level security;
revoke all on public.rounds from anon;
drop policy if exists "admin all" on public.rounds;
create policy "admin all" on public.rounds for all to authenticated using (public.is_admin()) with check (public.is_admin());

alter table public.orders         add column if not exists round_id bigint references public.rounds(id);
alter table public.deleted_orders add column if not exists round_id bigint;
create index if not exists orders_round_id_idx on public.orders (round_id);

-- Kolo 1 = všechny dosavadní objednávky (zůstává otevřené, uzavře ho admin tlačítkem „Nové kolo")
insert into public.rounds (number, started_at)
select 1, coalesce((select min(created_at) from public.orders), now())
where not exists (select 1 from public.rounds);
update public.orders         set round_id = (select id from public.rounds where number = 1) where round_id is null;
update public.deleted_orders set round_id = (select id from public.rounds where number = 1) where round_id is null;

-- Aktuální kolo (když žádné otevřené není, založí ho)
create or replace function public.current_round_id()
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare rid bigint;
begin
  select id into rid from rounds where closed_at is null order by number desc limit 1;
  if rid is null then
    perform pg_advisory_xact_lock(hashtext('rounds.number'));
    select id into rid from rounds where closed_at is null order by number desc limit 1;
    if rid is null then
      insert into rounds (number) values ((select coalesce(max(number), 0) + 1 from rounds)) returning id into rid;
    end if;
  end if;
  return rid;
end;
$$;
revoke execute on function public.current_round_id() from public, anon;

-- Objednávka bez kola → aktuální kolo.
-- Název triggeru je abecedně mezi enforce_order_prices a trigger_set_order_number, takže běží mezi nimi.
create or replace function public.set_order_round()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.round_id is null then
    new.round_id := public.current_round_id();
  end if;
  return new;
end;
$$;
drop trigger if exists set_order_round on public.orders;
create trigger set_order_round
  before insert on public.orders
  for each row execute function public.set_order_round();

-- Zákazník si kolo vybrat nemůže: enforce_order_prices mu round_id vynuluje
do $$
declare def text;
begin
  def := pg_get_functiondef('public.enforce_order_prices'::regproc);
  if position('new.round_id' in def) = 0 then
    if position('new.group_id     := null;' in def) = 0 then
      raise exception 'enforce_order_prices: nenalezen řádek s group_id';
    end if;
    def := replace(def, 'new.group_id     := null;', 'new.group_id     := null;
  new.round_id     := null;  -- doplní trigger set_order_round');
    execute def;
  end if;
end $$;

-- Tlačítko „Nové kolo": uzavře aktuální kolo a založí další (jen admin)
create or replace function public.start_new_round()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare r rounds;
begin
  if not public.is_admin() then
    raise exception 'Jen pro admina.';
  end if;
  perform pg_advisory_xact_lock(hashtext('rounds.number'));
  update rounds set closed_at = now() where closed_at is null;
  insert into rounds (number) values ((select coalesce(max(number), 0) + 1 from rounds)) returning * into r;
  return to_jsonb(r);
end;
$$;
revoke execute on function public.start_new_round() from public, anon;
grant execute on function public.start_new_round() to authenticated;

commit;
