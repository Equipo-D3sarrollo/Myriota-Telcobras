# ADR 001: Estructura del repositorio

- **Estado:** Propuesta
- **Fecha:** 5 de noviembre de 2026
- **Tarea del plan:** D4

## Contexto

Myriota muestra en tableros web y móviles los datos de un dispositivo IoT que llegan por la red satelital de Myriota. La arquitectura separa el frontend del backend y, dentro del backend, la entrada pública de datos de la API. Aquora concentra la conexión al PLC, la API, el tiempo real y la auditoría en un solo proceso de servidor. En Myriota, una parte recibe peticiones desde Internet y eso amplía la superficie de ataque.

Ya existen `apps/api` (NestJS, login) y `apps/app` (Expo, web y Android).

## Decisión

Un solo repositorio (monorepo npm) con aplicaciones que se despliegan por separado:

| Carpeta | Papel |
|---|---|
| `apps/app` | Frontend: web y Android desde el mismo código (Expo) |
| `apps/api` | Backend: API de lectura, login, permisos, auditoría y tiempo real |
| `apps/ingest` | Backend: recibe el POST del Destination de Myriota y guarda el mensaje crudo |
| `apps/worker` | Backend: decodifica, valida y escribe las lecturas; dead letter |
| `packages/contracts` | Esquemas zod compartidos (mensaje, lectura, DTO) |

Cada aplicación tiene su propio arranque y su propio usuario de base de datos. Dentro de cada servicio se aplican capas: presentación, aplicación, dominio e infraestructura, con las dependencias hacia el dominio.

## Alternativas descartadas

- **Dos repositorios (frontend y backend).** Los contratos compartidos habría que publicarlos como paquete y sincronizar versiones. Un cambio del formato del mensaje tocaría tres servicios en commits distintos.
- **Un solo servidor para todo el backend.** Deja la ingesta pública y el tablero en el mismo proceso. Una falla o un ataque al tablero detendría la recepción de datos.
- **Microservicios completos.** Exigen orquestador, trazabilidad y versionado de contratos, más operación de la que un equipo pequeño necesita hoy.

## Consecuencias

- Un cambio de contrato es un solo commit y una sola CI.
- La separación está en el despliegue, no en el repositorio. Cada app necesita su propio `Dockerfile` o comando de arranque.
- Si el Destination resulta ser AWS Lambda, `apps/ingest` se reemplaza por una función Lambda sin tocar las demás piezas.
- Si más adelante otro equipo necesita acceso a la ingesta sin ver el resto del código, se puede mover a su propio repositorio.
- La API de hoy (login) no está organizada en capas todavía. Se reorganiza al construir sus módulos.
