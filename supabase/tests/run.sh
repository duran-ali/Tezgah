#!/usr/bin/env bash
# Applies the migrations to a throwaway Postgres and checks the rules. Needs postgresql 15 or newer, no Supabase account.
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd); bin=$(ls -d /usr/lib/postgresql/*/bin | tail -1); d=$(mktemp -d); as=()
if [ "$(id -u)" = 0 ]; then chown postgres "$d"; as=(setpriv --reuid=postgres --regid=postgres --clear-groups); fi
trap '"${as[@]}" "$bin/pg_ctl" -D "$d/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$d"' EXIT
cd "$d"
"${as[@]}" "$bin/initdb" -D "$d/db" -U postgres -A trust --locale=C.UTF-8 >/dev/null
"${as[@]}" "$bin/pg_ctl" -D "$d/db" -o "-k $d -c listen_addresses=''" -w -l "$d/log" start >/dev/null
q=(psql -h "$d" -U postgres -X -q -v ON_ERROR_STOP=1)
# The parts of Supabase the migration relies on, with its default grants.
"${q[@]}" <<'SQL'
create role anon nologin; create role authenticated nologin;
create schema auth; create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
grant usage on schema public, auth to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
SQL
for f in "$here"/migrations/*.sql; do "${q[@]}" -1 < "$f"; done
"${q[@]}" -o /dev/null < "$here/tests/site.test.sql" && echo "SQL checks passed"
