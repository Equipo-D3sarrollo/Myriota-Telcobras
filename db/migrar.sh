#!/bin/sh
# Crea o actualiza las tablas y los usuarios de mínimo privilegio. Lo corre el contenedor "migrar" de
# docker-compose.prod.yml con el usuario dueño (DB_USER), antes de que arranquen api, ingest y worker.
set -eu

for v in DB_PASSWORD_API DB_PASSWORD_INGEST DB_PASSWORD_WORKER; do
  eval "valor=\${$v:-}"
  if [ -z "$valor" ]; then echo "Falta $v en .env" >&2; exit 1; fi
done

export PGHOST=db PGUSER="$DB_USER" PGPASSWORD="$DB_PASSWORD" PGDATABASE="$DB_NAME"
# Sin los avisos "already exists, skipping" de cada arranque; los errores sí salen.
export PGOPTIONS='-c client_min_messages=warning'
correr() { psql -v ON_ERROR_STOP=1 -q "$@"; }

# Orden: tickets depende de usuarios; los permisos, de todas las tablas.
for f in /sql/ingest/*.sql /sql/api/*.sql /sql/worker/*.sql; do
  echo "migrar: $f"
  correr -f "$f"
done

echo "migrar: permisos"
correr -v clave_api="$DB_PASSWORD_API" -v clave_ingest="$DB_PASSWORD_INGEST" \
  -v clave_worker="$DB_PASSWORD_WORKER" -f /sql/base/permisos.sql
echo "migrar: listo"
