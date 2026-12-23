-- =====================================================================
-- Mundo Setup - banco de dados das contas (Supabase / PostgreSQL)
--
-- Como usar: no painel do Supabase, abra "SQL Editor" > "New query",
-- cole este arquivo inteiro e clique em "Run". Pode rodar de novo sem
-- problema (os comandos usam "if not exists" / "or replace").
--
-- Ideia de segurança:
--  - O navegador NUNCA altera o XP direto. O XP só muda pelas funções
--    credit_xp e claim_daily_task, que conferem limites no servidor.
--  - Pedidos de compra entram sempre "Em análise" com 0 XP; só o
--    administrador aprova (função approve_purchase_claim, rodada aqui no
--    SQL Editor, que o site não consegue chamar).
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Tabelas
-- ---------------------------------------------------------------------

-- Perfil de cada conta (1 linha por usuário do auth.users)
create table if not exists public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  nickname        text not null check (char_length(nickname) between 3 and 20),
  xp              integer not null default 0 check (xp >= 0),
  rank            text not null default 'bronze',
  frame_equipada  text not null default 'bronze',
  streak          integer not null default 0,
  last_task_day   date,
  updated_at      timestamptz not null default now()
);

-- Histórico de todo XP ganho (serve também para conferir farm)
create table if not exists public.xp_events (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  amount      integer not null check (amount > 0 and amount <= 5000),
  source      text not null check (char_length(source) <= 60),
  created_at  timestamptz not null default now()
);
create index if not exists xp_events_user_dia on public.xp_events (user_id, source, created_at);

-- Missões diárias resgatadas (1 por missão por dia)
create table if not exists public.daily_task_claims (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  task_id     text not null check (task_id in ('checkin', 'jogar', 'radar', 'combo')),
  claim_date  date not null,
  claimed_at  timestamptz not null default now(),
  unique (user_id, task_id, claim_date)
);

-- Pedidos de XP por compras (aprovação manual)
create table if not exists public.purchase_claims (
  id            bigint generated always as identity primary key,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  store         text not null check (char_length(store) between 2 and 40),
  order_code    text not null check (char_length(order_code) between 3 and 60),
  order_date    date not null,
  approx_value  numeric(10, 2) not null check (approx_value > 0),
  status        text not null default 'Em análise' check (status in ('Em análise', 'Aprovado', 'Recusado')),
  xp_awarded    integer not null default 0 check (xp_awarded >= 0),
  created_at    timestamptz not null default now(),
  unique (store, order_code)  -- o mesmo pedido não pode ser enviado duas vezes
);


-- ---------------------------------------------------------------------
-- 2. Funções de apoio
-- ---------------------------------------------------------------------

-- Dia de hoje no fuso de São Paulo (as missões renovam à meia-noite daqui)
create or replace function public.hoje_sp()
returns date language sql stable as $$
  select (now() at time zone 'America/Sao_Paulo')::date;
$$;

-- Elo de acordo com o XP (mesmas faixas do js/ranks.js)
create or replace function public.rank_for_xp(p_xp integer)
returns text language sql immutable as $$
  select case
    when p_xp >= 12000 then 'obsidian'
    when p_xp >= 7000  then 'ruby'
    when p_xp >= 3500  then 'diamante'
    when p_xp >= 1500  then 'platina'
    when p_xp >= 500   then 'prata'
    else 'bronze'
  end;
$$;

-- Posição do elo (1 = bronze ... 6 = obsidian), para saber se a moldura está liberada
create or replace function public.rank_order(p_rank text)
returns integer language sql immutable as $$
  select array_position(array['bronze', 'prata', 'platina', 'diamante', 'ruby', 'obsidian'], p_rank);
$$;

-- Mantém "rank" e "updated_at" sempre certos
create or replace function public.profiles_sync()
returns trigger language plpgsql as $$
begin
  new.rank := public.rank_for_xp(new.xp);
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_sync on public.profiles;
create trigger profiles_sync
  before insert or update on public.profiles
  for each row execute function public.profiles_sync();

-- Cria o perfil sozinho quando alguém se cadastra (e-mail ou Google)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_nick text;
begin
  v_nick := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'nickname'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(new.email, '@', 1)
  );
  v_nick := left(v_nick, 20);
  if char_length(v_nick) < 3 then
    v_nick := 'jogador' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;
  insert into public.profiles (id, nickname) values (new.id, v_nick)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ---------------------------------------------------------------------
-- 3. Funções que o site chama (RPC) - conferem tudo no servidor
-- ---------------------------------------------------------------------

-- Credita XP dos jogos: no máximo 100 por vez, 60 s entre ganhos da mesma
-- origem e 200 XP por dia em cada origem. Retorna o XP total.
create or replace function public.credit_xp(p_amount integer, p_source text)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_hoje_total integer;
  v_ultimo timestamptz;
  v_xp integer;
begin
  if v_uid is null then
    raise exception 'sem-conta';
  end if;
  if p_amount is null or p_amount < 1 or p_amount > 100 then
    raise exception 'quantidade-invalida';
  end if;
  if p_source is null or p_source !~ '^jogo:[a-z0-9-]{1,40}$' then
    raise exception 'origem-invalida';  -- "missao:" e "compra:" são reservadas
  end if;

  select coalesce(sum(amount), 0), max(created_at)
    into v_hoje_total, v_ultimo
    from public.xp_events
   where user_id = v_uid
     and source = p_source
     and (created_at at time zone 'America/Sao_Paulo')::date = public.hoje_sp();

  if v_ultimo is not null and v_ultimo > now() - interval '60 seconds' then
    raise exception 'espera';
  end if;
  if v_hoje_total >= 200 then
    raise exception 'teto-diario';
  end if;
  p_amount := least(p_amount, 200 - v_hoje_total);

  insert into public.xp_events (user_id, amount, source) values (v_uid, p_amount, p_source);
  update public.profiles set xp = xp + p_amount where id = v_uid returning xp into v_xp;
  return v_xp;
end;
$$;

-- Resgata uma missão do dia (checkin +20, jogar +50, radar +30, combo +50).
-- O combo só sai depois das outras 3. Atualiza a sequência (streak).
create or replace function public.claim_daily_task(p_task text)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_dia date := public.hoje_sp();
  v_xp_missao integer;
  v_feitas integer;
  v_xp integer;
begin
  if v_uid is null then
    raise exception 'sem-conta';
  end if;

  v_xp_missao := case p_task
    when 'checkin' then 20
    when 'jogar'   then 50
    when 'radar'   then 30
    when 'combo'   then 50
  end;
  if v_xp_missao is null then
    raise exception 'missao-desconhecida';
  end if;

  if p_task = 'combo' then
    select count(*) into v_feitas
      from public.daily_task_claims
     where user_id = v_uid and claim_date = v_dia and task_id in ('checkin', 'jogar', 'radar');
    if v_feitas < 3 then
      raise exception 'combo-bloqueado';
    end if;
  end if;

  begin
    insert into public.daily_task_claims (user_id, task_id, claim_date) values (v_uid, p_task, v_dia);
  exception when unique_violation then
    raise exception 'ja-resgatada';
  end;

  insert into public.xp_events (user_id, amount, source) values (v_uid, v_xp_missao, 'missao:' || p_task);

  update public.profiles
     set xp = xp + v_xp_missao,
         streak = case
                    when last_task_day = v_dia then streak
                    when last_task_day = v_dia - 1 then streak + 1
                    else 1
                  end,
         last_task_day = v_dia
   where id = v_uid
  returning xp into v_xp;

  return v_xp;
end;
$$;

-- Equipa uma moldura já liberada pelo elo
create or replace function public.equip_frame(p_frame text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_xp integer;
begin
  if v_uid is null then
    raise exception 'sem-conta';
  end if;
  if public.rank_order(p_frame) is null then
    raise exception 'moldura-desconhecida';
  end if;
  select xp into v_xp from public.profiles where id = v_uid;
  if public.rank_order(p_frame) > public.rank_order(public.rank_for_xp(v_xp)) then
    raise exception 'moldura-bloqueada';
  end if;
  update public.profiles set frame_equipada = p_frame where id = v_uid;
end;
$$;

-- SÓ PARA O ADMINISTRADOR (rodar aqui no SQL Editor):
-- aprova um pedido de compra e credita o XP. Exemplo:
--   select public.approve_purchase_claim(12, 800);
-- Para recusar:
--   update public.purchase_claims set status = 'Recusado' where id = 12;
create or replace function public.approve_purchase_claim(p_claim_id bigint, p_xp integer)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid;
begin
  if p_xp is null or p_xp < 1 or p_xp > 5000 then
    raise exception 'xp-invalido';
  end if;
  update public.purchase_claims
     set status = 'Aprovado', xp_awarded = p_xp
   where id = p_claim_id and status = 'Em análise'
  returning user_id into v_uid;
  if v_uid is null then
    raise exception 'pedido-nao-encontrado-ou-ja-analisado';
  end if;
  insert into public.xp_events (user_id, amount, source) values (v_uid, p_xp, 'compra:' || p_claim_id);
  update public.profiles set xp = xp + p_xp where id = v_uid;
end;
$$;


-- ---------------------------------------------------------------------
-- 4. Permissões: quem pode chamar cada função
-- ---------------------------------------------------------------------
revoke all on function public.credit_xp(integer, text) from public, anon;
revoke all on function public.claim_daily_task(text) from public, anon;
revoke all on function public.equip_frame(text) from public, anon;
grant execute on function public.credit_xp(integer, text) to authenticated;
grant execute on function public.claim_daily_task(text) to authenticated;
grant execute on function public.equip_frame(text) to authenticated;

-- A aprovação de compras NÃO pode ser chamada pelo site (nem logado)
revoke all on function public.approve_purchase_claim(bigint, integer) from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 5. Row Level Security (RLS): cada pessoa só vê os próprios dados
-- ---------------------------------------------------------------------
alter table public.profiles          enable row level security;
alter table public.xp_events         enable row level security;
alter table public.daily_task_claims enable row level security;
alter table public.purchase_claims   enable row level security;

-- PROFILES: só leitura do próprio perfil.
-- Não existe política de INSERT/UPDATE/DELETE: o usuário não consegue
-- mudar o próprio xp, rank ou streak pelo navegador. O perfil é criado
-- pelo gatilho handle_new_user e alterado só pelas funções acima.
drop policy if exists "perfil: ler o proprio" on public.profiles;
create policy "perfil: ler o proprio" on public.profiles
  for select to authenticated using (id = auth.uid());

-- XP_EVENTS: só leitura do próprio histórico (inserção só pelas funções)
drop policy if exists "xp: ler o proprio" on public.xp_events;
create policy "xp: ler o proprio" on public.xp_events
  for select to authenticated using (user_id = auth.uid());

-- DAILY_TASK_CLAIMS: só leitura das próprias missões (resgate só pela função)
drop policy if exists "missoes: ler as proprias" on public.daily_task_claims;
create policy "missoes: ler as proprias" on public.daily_task_claims
  for select to authenticated using (user_id = auth.uid());

-- PURCHASE_CLAIMS: ler os próprios pedidos e criar pedidos novos,
-- obrigatoriamente "Em análise" e com 0 XP. Sem UPDATE/DELETE: o usuário
-- não consegue aprovar o próprio pedido.
drop policy if exists "compras: ler as proprias" on public.purchase_claims;
create policy "compras: ler as proprias" on public.purchase_claims
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "compras: enviar pedido" on public.purchase_claims;
create policy "compras: enviar pedido" on public.purchase_claims
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'Em análise' and xp_awarded = 0);

-- Reforço: tira do navegador qualquer permissão de alterar essas tabelas
revoke insert, update, delete on public.profiles, public.xp_events, public.daily_task_claims from anon, authenticated;
revoke update, delete on public.purchase_claims from anon, authenticated;
revoke all on public.purchase_claims from anon;
