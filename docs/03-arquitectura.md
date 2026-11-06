# 03. Arquitectura de Myriota

Tarea D4 del plan DES-PLN-2026-000. Versión borrador 0.1, 5 de noviembre de 2026.

Documento de apoyo: informe DES-INF-2026-000 «Arquitectura, base de datos y seguridad de Myriota» (PDF en `docs/informe-arquitectura/`). Decisiones: [ADR 001](adr/001-estructura-del-repositorio.md), [ADR 002](adr/002-entrada-de-mensajes.md) y [ADR 003](adr/003-historial-en-base-de-datos.md).

## 1. Cómo viaja el dato

```mermaid
flowchart LR
    D[Dispositivo IoT] --> M[Red satelital y Myriota Cloud]
    M -- "HTTPS POST" --> I["apps/ingest<br/>verifica y guarda el mensaje crudo"]
    I --> Q[(Cola en PostgreSQL)]
    Q --> W["apps/worker<br/>decodifica, valida, calidad"]
    W --> DB[(PostgreSQL + TimescaleDB)]
    W -. anómalo .-> DL[dead_letter]
    DB --> A["apps/api<br/>solo lectura de telemetría"]
    A -- "HTTPS + SSE o sondeo" --> C["apps/app<br/>web y Android"]
```

Cuatro piezas se despliegan por separado (`apps/app`, `apps/api`, `apps/ingest`, `apps/worker`) y comparten `packages/contracts`.

## 2. Capas dentro de cada servicio

| Capa | Contenido | Depende de |
|---|---|---|
| Presentación | Controladores y DTO validados con zod | Aplicación |
| Aplicación | Casos de uso y permisos | Dominio |
| Dominio | Lectura, calidad, frescura y reglas. Sin HTTP ni base de datos | Nada |
| Infraestructura | Repositorios, cola, adaptador de Myriota | Implementa las interfaces del dominio |

MVC clásico no aplica: la vista es la app Expo y el servidor solo entrega datos.

Estructura de carpetas propuesta para un servicio (por ejemplo `apps/api/src`):

```
modules/<modulo>/
  presentation/    controladores, DTO
  application/     casos de uso
  domain/          entidades, reglas, interfaces de repositorio
  infrastructure/  implementaciones (PostgreSQL, cola)
```

## 3. Modelo de datos y roles

Organización (colegio o punto de cliente) → sitio (kiosco o ubicación) → dispositivo (`TerminalId`) → lectura (magnitud, valor, unidad, hora del dispositivo, hora de llegada, calidad).

| Rol | Alcance | Puede |
|---|---|---|
| Administrador Telcobras | Todas las organizaciones | Altas, dead letter y auditoría |
| Operador Telcobras | Todas, solo lectura | Ver tableros y alertas de dispositivos que no reportan |
| Cliente (colegio) | Su organización | Ver tableros e histórico |
| Kiosco | Un sitio, solo lectura | Mostrar el tablero en una pantalla pública, con un token propio y revocable |

Los roles y quién puede exportar datos están por decidir con Comercial.

## 4. Reglas que la arquitectura debe cumplir

1. **El tablero no miente.** Un dato congelado se ve congelado y un valor sin calidad no se muestra como número.
2. **La hora es la del dispositivo**, no la de llegada. Si no es confiable, se guardan ambas y se marca la diferencia.
3. **Nada se pierde en silencio.** Lo anómalo va al dead letter con el motivo y es consultable.
4. **La web solo recibe datos de dominio**, nunca la carga cruda del dispositivo.
5. **Cada consulta se limita a la organización del usuario**, en la API y en la base (seguridad por filas).

## 5. Capacidad: 100 usuarios simultáneos desde el inicio

Requisito inicial: soportar al menos 100 usuarios concurrentes y escalar desde ahí. La arquitectura lo prepara así:

- **API sin estado** (JWT y cookie): se puede poner detrás de un balanceador y sumar instancias sin cambiar el código.
- **El tablero lee `latest_reading`**, una fila por dispositivo y magnitud. No recorre la tabla de series. El histórico usa el promedio por hora.
- **Tiempo real con SSE o sondeo.** Con demoras de minutos u horas, 100 conexiones abiertas no son un problema para Node.js. Con varias instancias de la API se necesitará un canal entre ellas (por ejemplo, `LISTEN/NOTIFY` de PostgreSQL).
- **Límite de peticiones** por usuario (10 por minuto en login y 300 por minuto en el resto, heredados de Aquora) y un pool de conexiones acotado por servicio.
- **Esto no se ha medido.** Antes de publicar se hace una prueba de carga con 100 usuarios simultáneos. Criterio de aceptación (tiempo de respuesta p95): [COMPLETAR].

## 6. Seguridad por capa (resumen)

| Capa | Controles principales |
|---|---|
| Ingesta | Solo HTTPS (TLS 1.2 o más), verificación del origen, `TerminalId` registrados, cuerpo máximo y límite por dispositivo, idempotencia (S-03, S-04, S-05, S-14) |
| API | JWT y permisos por rol y por organización, auditoría de accesos permitidos y denegados, CORS con lista cerrada, límite de peticiones (S-06, S-07, S-08, S-11) |
| Cliente | Cookie httpOnly y SameSite en la web, SecureStore en Android, CSP, sin `innerHTML`, sin mapas de código en producción (S-09) |
| Datos | Usuarios de base con mínimo privilegio, seguridad por filas, respaldos cifrados (S-10, S-13) |

La web (`app.[dominio]`) y la API (`api.[dominio]`) deben ser el mismo sitio para que `SameSite=Strict` funcione con el cliente separado. El dominio está por definir.

Los requisitos de prioridad alta (S-01 a S-09) son obligatorios antes de publicar. El detalle por requisito está en el informe DES-INF-2026-000.

## 7. Pendientes que condicionan el diseño

| # | Dato | Efecto |
|---|---|---|
| 1 | **Resuelto el 6 de noviembre:** el dispositivo usa UltraLite. La empresa ya tiene el dispositivo y el kit | Mensaje de 20 B (hasta 1.500 B), demoras de horas y «congelado» después de 31 h. Ver [01-myriota.md](01-myriota.md) |
| 2 | Tipo de Destination (HTTP o AWS Lambda) y si admite secreto o firma | Define `apps/ingest` y la verificación del origen |
| 3 | Qué se mide (energía, o temperatura y humedad) | Magnitudes y decodificador |
| 4 | Formato del mensaje: borrador en [04-formato-del-mensaje.md](04-formato-del-mensaje.md); falta confirmar qué se mide | `packages/contracts` y `apps/worker` |
| 5 | Retención y exportación de datos | Tamaño de la base y privacidad |
| 6 | Dónde se aloja y qué dominio se usa | Costo y cookies |
| 7 | Concepto de Legal sobre la Ley 1581 de 2012 | Privacidad (S-13) |
| 8 | Mensajes de bajada | Riesgo de seguridad |

## 8. Fuera de alcance de esta versión

Notificaciones y recomendaciones personalizadas (fase posterior), mensajes de bajada, exportación de datos y actualización automática de la APK.
