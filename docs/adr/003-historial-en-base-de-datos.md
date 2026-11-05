# ADR 003: Historial en base de datos

- **Estado:** Propuesta. La retención y el volumen real están por decidir.
- **Fecha:** 5 de noviembre de 2026
- **Tarea del plan:** D4

## Contexto

Aquora no guarda telemetría: la mantiene en memoria y solo guarda usuarios, auditoría y avisos. Myriota debe guardarla. El almacén de mensajes de Myriota no sirve como histórico: borra sin aviso los mensajes de más de 4 semanas.

Se necesita guardar usuarios, organizaciones, sitios y dispositivos (relacional) y lecturas en el tiempo. La base debe soportar al menos 100 usuarios concurrentes desde el inicio, con crecimiento posterior.

## Decisión

**PostgreSQL**, con la extensión **TimescaleDB Community** en producción, autoalojado. Una sola base con esquemas separados:

| Esquema | Contenido |
|---|---|
| `identity` | Usuarios, roles, sesiones |
| `catalog` | Organizaciones, sitios, dispositivos (`TerminalId`) |
| `telemetry` | `inbox` (mensaje crudo), `reading` (hypertable), `latest_reading` (última lectura por dispositivo y magnitud), `dead_letter` |
| `audit` | Accesos permitidos y denegados |

- **Lecturas:** tabla `reading` particionada por tiempo, con compresión y un promedio por hora (agregado continuo). Las gráficas de histórico usan el agregado; el tablero lee `latest_reading`, que el worker actualiza en cada mensaje aceptado. Así 100 usuarios consultando el tablero no recorren las series.
- **Aislamiento entre clientes:** seguridad por filas (row level security) por organización, además del filtro de la API.
- **Usuarios de base por servicio, con mínimo privilegio:** `ingest` solo inserta en `inbox`; `worker` escribe lecturas; `api` solo lee telemetría y escribe usuarios y auditoría.
- **Desarrollo y piloto:** PostgreSQL en un contenedor local. Neon o Supabase gratuitos sirven solo para pruebas.

## Alternativas descartadas

| Opción | Motivo |
|---|---|
| PostgreSQL simple | Válida si el volumen es bajo, pero sin compresión ni agregados. Se puede empezar con ella y activar TimescaleDB después |
| Neon o Supabase, plan gratuito | 0,5 GB y 500 MB. Neon suspende el cómputo por inactividad y Supabase pausa el proyecto tras una semana. Con el ejemplo de volumen del informe (cerca de 0,7 GB al año) se llenan en menos de un año |
| InfluxDB Cloud, plan gratuito | Retención de 30 días y escritura limitada. No guarda usuarios ni relaciones; habría que operar una segunda base |
| MySQL o MariaDB (como Aquora) | Permitiría reutilizar migraciones, pero no tiene seguridad por filas ni funciones de series de tiempo |

Los límites de los planes salen de páginas de terceros del 4 de noviembre de 2026. Se confirman en la página oficial antes de decidir.

## Consecuencias

- Las migraciones de Aquora (MySQL) se reescriben para PostgreSQL. Se conserva el método de migraciones numeradas.
- La licencia de TimescaleDB Community permite uso propio en producción, pero no ofrecerlo como servicio a terceros. Se usa la imagen estándar, no la `-oss`.
- Hay que operar respaldos cifrados y una restauración probada (S-10).
- **Retención:** pendiente. Propuesta: mensaje crudo por un periodo corto, lecturas con compresión por un periodo por definir y promedio por hora sin vencimiento. La decisión es de Gerencia y Comercial, y el concepto de Legal sobre la Ley 1581 de 2012 sigue pendiente.
- **Volumen:** el dato de 100 dispositivos con un mensaje cada 15 minutos es un supuesto. Se recalcula con los valores reales.
