-- Checks the migration on a plain Postgres. Run with supabase/tests/run.sh
\set ON_ERROR_STOP on
\set QUIET on
create schema t;
create function t.as_user(u uuid) returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claims', case when u is null then '' else json_build_object('sub', u)::text end, false);
  execute 'set role ' || case when u is null then 'anon' else 'authenticated' end; end $$;
-- Runs a statement that must fail with the given text.
create function t.fails(q text, why text) returns void language plpgsql as $$ begin
  begin execute q; exception when others then
    if sqlerrm like '%' || why || '%' then return; end if; raise exception 'WRONG ERROR for %: %', q, sqlerrm; end;
  raise exception 'SHOULD HAVE FAILED: %', q; end $$;
create function t.same(got anyelement, want anyelement, what text) returns void language plpgsql as $$ begin
  if got is distinct from want then raise exception '%: got %, want %', what, got, want; end if; end $$;
grant usage on schema t to anon, authenticated;
\set a '''00000000-0000-0000-0000-00000000000a'''
\set b '''00000000-0000-0000-0000-00000000000b'''

insert into auth.users (id, raw_user_meta_data) values (:a, '{"username":"Ayşe"}'), (:b, '{"username":"usta_b"}');
select t.fails($$insert into auth.users (id, raw_user_meta_data) values (gen_random_uuid(), '{"username":"AYŞE"}')$$, 'duplicate') where lower('AYŞE') = lower('Ayşe');
select t.fails($$insert into auth.users (id, raw_user_meta_data) values (gen_random_uuid(), '{"username":"USTA_B"}')$$, 'duplicate');
select t.fails($$insert into auth.users (id, raw_user_meta_data) values (gen_random_uuid(), '{"username":"<b>x</b>"}')$$, 'check constraint');
select t.fails($$insert into auth.users (id, raw_user_meta_data) values (gen_random_uuid(), '{}')$$, 'null value');

-- A guest reads the public parts and nothing else.
select t.as_user(null);
select t.same(public.username_free('USTA_b'), false, 'taken'); select t.same(public.username_free('yeni'), true, 'free');
select t.fails('select is_admin from public.profiles', 'permission denied');
select t.fails('select * from public.visits', 'permission denied');
select t.fails('select * from auth.users', 'permission denied');
select t.fails($$select public.add_comment('merhaba')$$, 'permission denied');
select t.fails($$select public.finish_build('7001', true)$$, 'permission denied');
select t.fails('select public.new_profile()', 'permission denied');
-- Visits are counted, but the total stays inside.
select public.visit(); select public.visit();
reset role; select t.same((select sum(n) from public.visits), 2::numeric, 'two visits'); select t.as_user(null);

-- Points: fixed by the server, once per movement, bonus can be added later.
select t.as_user(:a);
select t.same(public.finish_build('7001', false) -> 'builds', '{"7001": false}'::jsonb, 'first build');
select public.finish_build('7001', false); select t.same(points, 150, 'no double points') from public.masters where username = 'Ayşe';
select public.finish_build('7001', true); select t.same(points, 200, 'hand bonus') from public.masters where username = 'Ayşe';
select public.finish_build('7001', false); select t.same(points, 200, 'bonus stays') from public.masters where username = 'Ayşe';
select t.fails($$select public.finish_build('9999', true)$$, 'unknown_calibre');
select t.fails($$insert into public.builds (user_id, calibre) values ('00000000-0000-0000-0000-00000000000a', '6497-1')$$, 'permission denied');
select t.fails('update public.profiles set is_admin = true', 'permission denied');
select t.fails('update public.calibres set points = 9999', 'permission denied');

-- Comments: trimmed, limited, removable only by their writer or an admin.
select t.fails($$select public.add_comment(E' \n a ')$$, 'bad_length'); select t.fails($$select public.add_comment(repeat('x', 501))$$, 'bad_length'); select t.fails('select public.add_comment(null)', 'bad_length');
select t.fails($$select public.add_comment('selam', '9999')$$, 'foreign key');
select public.add_comment(E'  Çok güzel <script>\n', '7001') as c \gset
select t.same(body, 'Çok güzel <script>', 'trimmed') from public.comment_feed where id = :c;
select t.fails($$select public.add_comment('hemen bir daha')$$, 'too_fast');
select t.fails($$insert into public.comments (user_id, body) values ('00000000-0000-0000-0000-00000000000b', 'sahte')$$, 'permission denied');
select t.as_user(:b);
select t.same(public.remove_comment(:c), false, 'not yours'); select t.same(count(*), 1::bigint, 'still there') from public.comments;
reset role; update public.profiles set is_admin = true where id = :b; select t.as_user(:b);
select t.same(public.remove_comment(:c), true, 'admin removes');

-- Deleting an account takes its points and comments along, and nobody else's.
select public.finish_build('6497-1', false); select public.add_comment('benimki kalsın');
select t.as_user(:a); select public.delete_account(); reset role;
select t.same(array(select username from public.profiles), array['usta_b'], 'only b left'); select t.same(count(*), 1::bigint, 'b builds') from public.builds; select t.same(count(*), 1::bigint, 'b comments') from public.comments;
\echo SQL OK
