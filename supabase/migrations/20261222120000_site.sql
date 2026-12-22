-- Accounts, points, comments and the visitor counter of Saat Atölyesi.
-- Browsers may only read the public columns below. Every write goes through a function that checks it.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_ÇĞİÖŞÜçğıöşü]{3,20}$'),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index profiles_username_key on public.profiles (lower(username));

-- What finishing each movement is worth. The browser never sends points.
create table public.calibres (
  id text primary key,
  points int not null check (points > 0),
  hand_bonus int not null check (hand_bonus >= 0)
);
insert into public.calibres (id, points, hand_bonus) values
  ('6497-1', 100, 50), ('6498-1', 100, 50), ('7001', 150, 50), ('2824-2', 250, 50);

-- One row per person and movement, so building the same watch again earns nothing.
create table public.builds (
  user_id uuid not null references public.profiles on delete cascade,
  calibre text not null references public.calibres,
  by_hand boolean not null default false,
  finished_at timestamptz not null default now(),
  primary key (user_id, calibre)
);

create table public.comments (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  calibre text references public.calibres,
  body text not null check (char_length(body) between 2 and 500),
  created_at timestamptz not null default now()
);
create index comments_newest on public.comments (id desc);
create index comments_user on public.comments (user_id, created_at desc);

-- Daily totals only: no address, no browser details, no visitor id.
create table public.visits (day date primary key, n bigint not null default 0);

alter table public.profiles enable row level security;
alter table public.calibres enable row level security;
alter table public.builds enable row level security;
alter table public.comments enable row level security;
alter table public.visits enable row level security;

revoke all on public.profiles, public.calibres, public.builds, public.comments, public.visits from anon, authenticated;
grant select (id, username, created_at) on public.profiles to anon, authenticated;
grant select on public.calibres, public.builds, public.comments to anon, authenticated;
create policy "public read" on public.profiles for select to anon, authenticated using (true);
create policy "public read" on public.calibres for select to anon, authenticated using (true);
create policy "public read" on public.builds for select to anon, authenticated using (true);
create policy "public read" on public.comments for select to anon, authenticated using (true);

create view public.masters with (security_invoker = true) as
  select p.username, sum(c.points + case when b.by_hand then c.hand_bonus else 0 end)::int as points,
         count(*)::int as builds, max(b.finished_at) as reached_at
  from public.builds b join public.calibres c on c.id = b.calibre join public.profiles p on p.id = b.user_id
  group by p.id, p.username;
create view public.comment_feed with (security_invoker = true) as
  select c.id, c.user_id, p.username, c.calibre, c.body, c.created_at
  from public.comments c join public.profiles p on p.id = c.user_id;
revoke all on public.masters, public.comment_feed from anon, authenticated;
grant select on public.masters, public.comment_feed to anon, authenticated;

-- Sign-up carries the username in the account's metadata.
create function public.new_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username) values (new.id, new.raw_user_meta_data ->> 'username');
  return new;
end $$;
create trigger new_profile after insert on auth.users for each row execute function public.new_profile();

create function public.username_free(name text) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.profiles where lower(username) = lower(name));
$$;

create function public.me() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'username', p.username, 'is_admin', p.is_admin,
    'builds', coalesce((select jsonb_object_agg(b.calibre, b.by_hand) from public.builds b where b.user_id = p.id), '{}'::jsonb))
  from public.profiles p where p.id = (select auth.uid());
$$;

-- Records a finished movement. Building it by hand later still earns the bonus.
create function public.finish_build(calibre_id text, hand boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from public.calibres where id = calibre_id) then raise exception 'unknown_calibre'; end if;
  insert into public.builds as b (user_id, calibre, by_hand) values (auth.uid(), calibre_id, coalesce(hand, false))
    on conflict (user_id, calibre) do update set by_hand = true, finished_at = now() where excluded.by_hand and not b.by_hand;
  return public.me();
end $$;

create function public.add_comment(comment_body text, calibre_id text default null) returns bigint language plpgsql security definer set search_path = '' as $$
declare new_id bigint; clean text := btrim(comment_body, E' \t\r\n');
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if clean is null or char_length(clean) not between 2 and 500 then raise exception 'bad_length'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0)); -- two tabs cannot slip past the limits together
  if exists (select 1 from public.comments where user_id = auth.uid() and created_at > now() - interval '20 seconds')
     or (select count(*) from public.comments where user_id = auth.uid() and created_at > now() - interval '1 day') >= 30
  then raise exception 'too_fast'; end if;
  insert into public.comments (user_id, calibre, body) values (auth.uid(), calibre_id, clean) returning id into new_id;
  return new_id;
end $$;

-- People remove their own comments; an admin removes any.
create function public.remove_comment(comment_id bigint) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.comments c where c.id = comment_id
    and (c.user_id = auth.uid() or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));
  return found;
end $$;

create function public.delete_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- The browser asks to be counted once a day; other times it only reads the total.
create function public.visit(count_me boolean) returns bigint language plpgsql security definer set search_path = '' as $$
begin
  if count_me then
    insert into public.visits as v (day, n) values ((now() at time zone 'Europe/Istanbul')::date, 1) on conflict (day) do update set n = v.n + 1;
  end if;
  return (select coalesce(sum(n), 0) from public.visits);
end $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.username_free(text), public.visit(boolean) to anon, authenticated;
grant execute on function public.me(), public.finish_build(text, boolean), public.add_comment(text, text), public.remove_comment(bigint), public.delete_account() to authenticated;
