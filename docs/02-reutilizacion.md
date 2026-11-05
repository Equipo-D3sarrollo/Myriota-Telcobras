# 02. Qué se reutiliza de Aquora

Tarea D2 del plan DES-PLN-2026-000. Fecha: 5 de noviembre de 2026.

## Alcance y fuentes

- Repositorio revisado: `monitor-ptap` de Aquora, rama de producción, commit `076ff03`. Ruta local: `Aquora/monitor-ptap-pruebas-aquora`.
- Se revisaron `apps/api/src/modules`, `apps/api/src/infrastructure/connectivity`, `apps/mobile` y `packages/shared`.
- Todo se hizo en modo lectura. No se ejecutó ni se modificó código de Aquora.
- **Profundidad:** se leyó el código completo de pocas piezas (`stale-data.detector.ts`, `liveness.tracker.ts`, `dead-letter.buffer.ts`, `users.controller.ts`, `useSnapshot.ts`, `last-snapshot-store.ts`, el puerto del adaptador y el cargador del mapeo). El resto se decidió por nombre, comentarios y estructura. Cada pieza se vuelve a leer antes de portarla.

**Leyenda de decisiones:** **Copiar** (casi sin cambios), **Ajustar** (se porta con cambios), **Posponer** (útil, pero no en la primera versión), **No sirve** (depende del PLC o de la planta de agua).

## 1. API: `apps/api/src/modules`

| Parte | Decisión | Motivo |
|---|---|---|
| `auth` (JWT, Argon2id con pepper, guardas, decoradores) | **Copiar** | Ya está portada en Myriota. Falta traer `permission.guard.ts` y `decorators/require-permission.decorator.ts` |
| `auth/guards/plant-scope.guard.ts` | **Ajustar** | El alcance por planta pasa a alcance por organización y sitio |
| `auth` registro y verificación de correo (`email-verification.repository.ts`, módulo `email`) | **Posponer** | Los usuarios de colegios los da de alta un administrador. Un registro abierto va contra S-07 |
| `users` (listar, cambiar rol, activar, con auditoría) | **Ajustar** | Sirve para administrar usuarios. Hay que agregar la organización a cada usuario. El flujo de «pendientes de aprobación» (`isActive=false`) queda como opción |
| `notifications`: `notification.repository.ts` (deduplicación diaria, historial, «visto» por usuario) | **Posponer** | Es el modelo para las notificaciones futuras. La tabla se reescribe para PostgreSQL |
| `notifications`: `stale-data.detector.ts` | **Ajustar** | Es la base de la alerta «dispositivo no reporta». Mide con la hora del dato y no con el reloj del proceso, evalúa por señal y avisa una vez al día. El umbral (hoy 1 h) pasa a depender de la red |
| `notifications`: `push.dispatcher.ts`, `fcm.sender.ts`, `device-push-token.*` | **Posponer** | Avisos push: fase 4 |
| `notifications`: detectores de tanque y válvula, `tank-*`, `flow-hourly.repository.ts` | **No sirve** | Lógica de plantas de agua |
| `mapping` (editar el mapeo desde la app) | **No sirve** | Edita señales de un PLC. Del mapeo solo sirve la idea de un archivo de configuración versionado para el decodificador |
| `commands` (mando y firma de comandos de válvulas) | **No sirve** | Myriota es de solo lectura. Si hay mensajes de bajada, la firma de comandos es el modelo a seguir |
| `plants` | **Ajustar** | Pasa a `organizaciones`, `sitios` y `dispositivos` |
| `reports` | **No sirve** | Reportes de la planta de tratamiento |
| `health` | **Copiar** | Endpoints de salud para cada servicio. Se quita `opc-health.ts` |
| `app-release` (actualización de la APK y novedades) | **Posponer** | Distribución de Android: más adelante |

## 2. Infraestructura: `apps/api/src/infrastructure`

| Parte | Decisión | Motivo |
|---|---|---|
| `http-hardening.config.ts` | **Copiar** | Ya está portada. Se usa también en `apps/ingest` |
| `validation/zod-validation.pipe.ts` | **Copiar** | Ya está portada. Los esquemas pasan a `packages/contracts` |
| `audit/` (`audit-log.service.ts`, `audit.middleware.ts`, `audit-retention.service.ts`) y migración `0002` | **Ajustar** | Accesos permitidos y denegados. Se reescriben las tablas de MySQL a PostgreSQL |
| `logging/` y `metrics/` | **Copiar** | Logs JSON y `/metrics` protegido. Se quitan las métricas de OPC UA (`opc-metrics.subscriber.ts`) |
| `database/` y `scripts/migrate.ts` | **Ajustar** | Mismo método de migraciones numeradas. Aquora usa MySQL (puerto 3306 por defecto); Myriota usa PostgreSQL |
| `connectivity/ports/connectivity-adapter.port.ts` | **Ajustar** | Se lleva el patrón de puerto y adaptador. El contrato cambia: de buffers del PLC por suscripción a mensajes de Myriota por POST |
| `connectivity/adapters/simulator/` | **Ajustar** | El simulador permite desarrollar sin satélite. Debe producir mensajes tardíos, repetidos y fuera de orden |
| `connectivity/adapters/opcua/`, `opcua/`, `bridge/`, `bridge-orchestrator.service.ts` | **No sirve** | Conexión, vigilancia y latido del PLC |
| `connectivity/pipeline/quality.evaluator.ts` | **Ajustar** | Rangos por sensor (por ejemplo, humedad de 0 a 100 %) |
| `connectivity/pipeline/plant-snapshot.dto.ts`, `snapshot.builder.ts`, `plant-cache.ts` | **Ajustar** | «Planta» pasa a «dispositivo» y «señal» a «magnitud». La caché de última lectura pasa a una tabla `latest_reading` |
| `connectivity/pipeline/liveness.tracker.ts` | **Ajustar** | Ver la lección 1. Sus estados reales son `live`, `stable` y `frozen`. El informe DES-INF-2026-000 v1.1 decía `live`, `idle`, `stale` y `unknown` |
| `connectivity/pipeline/dead-letter.buffer.ts` | **Ajustar** | Aquora lo guarda solo en RAM (500 entradas, sin persistir). Myriota debe guardarlo en la base para que sea consultable |
| `connectivity/pipeline/mapping.engine.ts`, `connectivity/mapping/` | **No sirve** | Motor de mapeo de buffers del PLC. Solo queda la idea de configuración versionada |
| `connectivity/pipeline/tank-autonomy.store.ts`, `dia-operativo.ts` | **No sirve** | Lógica de tanques y de jornadas de planta |
| `connectivity/connectivity.gateway.ts` (Socket.IO) | **No sirve** | Se reemplaza por SSE o sondeo, porque la latencia es de minutos u horas |
| `connectivity/diagnostics*`, `route-check.service.ts`, `route-probe.sampler.ts` | **No sirve** | Diagnóstico de la ruta al PLC |

## 3. Paquete compartido: `packages/shared`

Un solo archivo de 694 líneas. En Myriota su equivalente es `packages/contracts`.

| Parte | Decisión | Motivo |
|---|---|---|
| `Role`, `Permission`, `hasPermission`, `ROLES`, `PERMISSIONS` | **Ajustar** | El modelo de permisos se conserva. Los roles pasan a administrador, operador, cliente y kiosco |
| `AuthUser`, `UserSummary` | **Ajustar** | Se agrega la organización |
| `LivenessDto`, `LivenessState`, `SignalDto`, `OpcQuality`, `PlantSnapshotDto` | **Ajustar** | Se renombran a dispositivo y magnitud. La calidad deja de ser la de OPC UA |
| `isOutOfOperatingRange`, `hasRangeAnomaly` | **Ajustar** | El mismo predicado sirve al cliente y al detector. Es la regla «la bandeja no contradice al tablero» |
| `NotificationKind`, `NotificationPrefsDto`, funciones de avisos | **Posponer** | Fase 4 |
| `Tank`, `Valve`, `TankAutonomyDto`, `BridgeStatus`, `CONNECTION_CODES`, `classifyBridge` | **No sirve** | PLC y plantas |

## 4. App: `apps/mobile`

Aquora usa la misma carpeta para web y Android. En Myriota es `apps/app`.

| Parte | Decisión | Motivo |
|---|---|---|
| `LiveBadge`, `ConnectionBanner`, `OfflineNotice`, `Skeleton`, `ToastHost` | **Ajustar** | «Hace cuánto se midió» es el elemento principal. Cambian los textos y los umbrales |
| `GaugeCard`, `GroupHeader`, `SenalDetalle`, `DashboardSummary` | **Ajustar** | Tarjetas por magnitud en lugar de por señal de planta |
| `PlantSelector` | **Ajustar** | Pasa a selector de sitio o dispositivo |
| `UserCard`, `usuarios.tsx` | **Ajustar** | Administración de usuarios por organización |
| `hooks/useSnapshot.ts` | **Ajustar** | Se conserva React Query y la última lectura como respaldo. Se quita Socket.IO y el control de huecos por `sequence` |
| `services/last-snapshot-store.ts` | **Copiar** | Respaldo local de la última lectura, siempre marcada como congelada. Con demoras de horas es más útil que en Aquora |
| `services/session-store.ts`, `auth.ts`, `api.ts` | **Ajustar** | Myriota ya tiene su login. Se toma el patrón de `api.ts` y de la sesión |
| `services/plant-status.ts`, `signal-groups.ts`, `signal-kind.ts` | **Ajustar** | Se reescriben con las magnitudes de Myriota. Se conservan sus pruebas como modelo |
| `services/socket.ts`, `plant-stream.ts` | **No sirve** | Reemplazados por SSE o sondeo |
| `FlowMeterCard`, `TankGaugeCard`, `Valve*`, `valves.ts`, `tanks.ts`, `command-signatures.ts`, `BotonSilencio` | **No sirve** | Válvulas, tanques y medidores |
| `Notification*`, `push-*`, `device-notifications.ts`, `useNotifications`, `alertas.tsx` | **Posponer** | Fase 4 |
| `app-release*`, `AppUpdateBanner`, `Novedades*` | **Posponer** | Distribución de Android |
| `ConnectionDiagnostics`, `ProbarCanalDialog`, `diagnostics-export.ts`, `desarrollador.tsx`, `reportes.tsx`, `electrovalvulas.tsx` | **No sirve** | Diagnóstico del PLC, reportes y válvulas |
| `constants/colors.ts` | **No sirve** | Myriota ya tiene su tema en `constants/theme.ts` |

## 5. Lecciones de Aquora que se heredan

1. **Una cota larga para «congelado»** (`liveness.tracker.ts`). Aquora quitó el criterio de tiempo y una planta con datos de 24 días quedó como `stable`. En Myriota, un dispositivo sin mensajes más allá de la vida máxima de un mensaje (31 h en UltraLite) debe verse como congelado.
2. **Medir con la hora del dato** (`stale-data.detector.ts`). El reloj del proceso se reinicia con el servicio y la hora del dato no. En Myriota, la hora del dispositivo, no la de llegada.
3. **Evaluar por magnitud, no por dispositivo.** Un dispositivo con una magnitud viva y nueve congeladas no está fresco.
4. **Un aviso por día por problema**, con la deduplicación en un índice único de la base y no en el código.
5. **El cliente conserva la última lectura** y la muestra siempre como congelada. Nunca una pantalla vacía ni un dato viejo que parezca fresco.

## 6. Resumen

| Decisión | Piezas |
|---|---|
| Copiar | `auth` (ya hecha), `http-hardening`, `zod-validation.pipe`, `logging`, `metrics`, `health`, `last-snapshot-store` |
| Ajustar | `users`, `plants`, `audit`, `database` y migraciones, puerto y simulador, `quality.evaluator`, `liveness.tracker`, `dead-letter`, tipos compartidos, componentes de estado de la app, `useSnapshot` |
| Posponer | Notificaciones y push, registro con correo, actualización de la APK |
| No sirve | OPC UA y bridge, mapeo del PLC, comandos de válvulas, tanques, reportes, Socket.IO |
