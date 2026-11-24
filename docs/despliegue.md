# Despliegue en un servidor

Todo corre en Docker con `docker-compose.prod.yml`. El servidor solo necesita Docker y los puertos 80 y 443 abiertos hacia internet. Sirve igual para el servidor propio de Telcobras o un VPS (Hostinger, DigitalOcean).

## Qué levanta

| Contenedor | Qué hace | Expuesto |
|---|---|---|
| `proxy` | Caddy: HTTPS automático, sirve la web y reparte `/api` e `/ingest` | Sí, 80 y 443 |
| `api` | API NestJS (login, lecturas, usuarios, tickets) | No |
| `ingest` | Recibe los POST del Destination HTTP de Myriota | No (solo vía proxy en `/ingest`) |
| `worker` | Decodifica la bandeja a `lecturas` o `dead_letter` | No |
| `db` | PostgreSQL + TimescaleDB | No |

## Requisitos previos

1. Un nombre de dominio (por ejemplo `myriota.telcobras.com`) con un registro DNS tipo A que apunte a la IP pública del servidor. Sin dominio no hay certificado HTTPS válido. Responsable del DNS: [COMPLETAR].
2. Puertos 80 y 443 abiertos en el firewall y en el router hacia el servidor. El 80 lo usa Let's Encrypt para validar.
3. Docker Engine con el plugin Compose.

## Pasos

1. Copiar el proyecto al servidor (`git clone`).
2. `cp .env.example .env` y rellenar. Usar secretos nuevos, distintos de los de desarrollo:
   - `DOMINIO` con el dominio real.
   - `CORS_ORIGINS=https://<dominio>`.
   - `JWT_SECRET`, `PASSWORD_PEPPER_V1_BASE64`, `DB_PASSWORD`, `INGEST_SECRET`, `SEED_USER_*`.
   - `MYRIOTA_API_TOKEN` y `SITE_LATITUDE`/`SITE_LONGITUDE` para las pasadas.
3. `docker compose -f docker-compose.prod.yml up -d --build`
4. Revisar: `docker compose -f docker-compose.prod.yml ps` (todos `healthy` o `running`) y abrir `https://<dominio>`.
5. Apuntar el Destination HTTP de Myriota a `https://<dominio>/ingest`, con la misma cabecera `X-Api-Key` que `INGEST_SECRET`. La URL se cambia por la API de Myriota (`PUT /destinations/{id}`); ver `docs/referencia/myriota-api.md`.

## Operación

- Actualizar: `git pull` y repetir el paso 3. Solo se reconstruye lo que cambió.
- Logs: `docker compose -f docker-compose.prod.yml logs -f api` (también `ingest`, `worker`, `proxy`). Rotan solos (3 × 10 MB por contenedor).
- Respaldo de la base: `docker compose -f docker-compose.prod.yml exec db pg_dump -U myriota myriota > respaldo.sql`. Guardarlo cifrado y fuera del servidor (S-10). Frecuencia: [COMPLETAR].
- Los datos viven en el volumen `myriota-prod_db-data`. `docker compose down` no lo borra; `down -v` sí.

## Pendientes antes de publicar

- Usuario de base de datos de mínimo privilegio para api, ingest y worker (S-10).
- Revisar la política de contenido (CSP) en el navegador con la web real: mapa, video del login y fuentes.
- Respaldos automáticos.
