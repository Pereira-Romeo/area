#!/bin/sh
# Sandbox-only helper (apt, root). On your machine use: docker compose up -d postgres redis
pg_ctlcluster 16 main status >/dev/null 2>&1 || pg_ctlcluster 16 main start
until su postgres -c "psql -tAc 'select 1'" >/dev/null 2>&1; do sleep 0.5; done
su postgres -c "psql -tAc \"select 1 from pg_roles where rolname='area'\"" | grep -q 1 || \
  su postgres -c "psql -c \"create role area login superuser password 'area'\"" >/dev/null
su postgres -c "psql -tAc \"select 1 from pg_database where datname='area'\"" | grep -q 1 || \
  su postgres -c "createdb -O area area"
redis-cli ping >/dev/null 2>&1 || { mkdir -p /tmp/redis; redis-server --daemonize yes --appendonly yes --dir /tmp/redis >/dev/null; }
until redis-cli ping >/dev/null 2>&1; do sleep 0.3; done
echo "infra ready: postgres://area:area@127.0.0.1:5432/area  redis://127.0.0.1:6379"
