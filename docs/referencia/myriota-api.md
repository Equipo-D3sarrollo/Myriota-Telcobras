# Referencia: API en la nube de Myriota

Fuente: especificaciones OpenAPI «Destination Management» y «Module Management» (versión v1), descargadas del portal de desarrolladores de Myriota por Diego Pesillo, y la página «Authentication». Consultado el 10 de noviembre de 2026. Es un resumen: la fuente es la especificación.

URL base: `https://api.myriota.com/v1`, solo HTTPS.

## Autenticación

- JWT en la cabecera `Authorization`. Sin token válido o por HTTP plano, la petición falla.
- El `IdToken` se obtiene con `tools/myriota_auth.py` del SDK UltraLite y **dura 1 hora**.
- Para servidor a servidor se crea un token de larga duración en Device Manager (menú «Tokens», botón «Create»). Se muestra una sola vez y Myriota no lo guarda. Va en un gestor de secretos o variable de entorno, nunca en el repositorio ni en el paquete web (S-10).

## Destinations (`/destinations`)

| Operación | Ruta |
|---|---|
| Crear | `POST /destinations` |
| Listar | `GET /destinations` (paginado con `NextItem`) |
| Leer / actualizar / borrar | `GET`, `PUT`, `DELETE /destinations/{DestinationId}` (borra solo si no tiene módulos) |
| Cabeceras | `PUT /destinations/{DestinationId}/headers` y `DELETE .../headers/{Key}` |
| Asociar módulos | `POST /destinations/{DestinationId}/modules` (un módulo por llamada), `GET` para listarlos, `DELETE .../modules/{ModuleId}` |
| **Mensaje de prueba** | `POST /destinations/message` |

Tipos de Destination:
- **HTTP:** `Type: "http"`, `Url` (recibe un `POST`) y `SignData`.
- **Lambda:** `Type: "lambda"`, `FunctionArn`, `RoleArn`, `SignData`.

Lo que cambia el diseño:
- **`SignData`:** si es `true`, Myriota firma los mensajes que envía al Destination. La especificación no dice cómo verificar la firma. Pendiente.
- **`Headers`:** cabeceras que Myriota agrega a cada envío. Sirven para un secreto compartido (por ejemplo `X-Api-Key`) que `apps/ingest` verifica. Las cabeceras del módulo pisan las del Destination.
- **Mensaje de prueba:** `POST /destinations/message` con `Message` (hexadecimal, máximo 40 caracteres = 20 B) y `DestinationId`. Llega como si viniera del módulo ficticio `0000000000`. Permite probar la ingesta sin esperar al satélite.

**Cuerpo real del POST (confirmado el 10 de noviembre de 2026 con un mensaje de prueba, SignData apagado):**

```json
{
  "EndpointRef": "n2ce6vCITzKu:iRIQUBtASY2z",
  "Timestamp": 1794345719,
  "Data": "{\"Packets\": [{\"Timestamp\": 1794345719, \"TerminalId\": \"0000000000\", \"Value\": \"0735eee16a847f0402531f63d2ba09cccccccccc\"}]}",
  "Id": "92571426-9240-438e-8353-ff1184491c81"
}
```

- `Data` es **una cadena JSON dentro del JSON**: hay que analizarla otra vez. Contiene `Packets`, un arreglo: un POST puede traer más de un mensaje.
- Cada paquete trae `Timestamp` (epoch), `TerminalId` y `Value` (hexadecimal).
- `Id` identifica la entrega. Para idempotencia por mensaje usar `TerminalId` + `Timestamp` + `Value`, no el cuerpo completo.
- Cabeceras recibidas: `content-type: application/json`, `user-agent: myriota`, más la cabecera propia del Destination (`X-Api-Key`). Con SignData apagado no llega ninguna firma.
- Sin confirmar: formato con `SignData` encendido, respuesta que Myriota espera además del 2xx, política de reintentos.

## Modules (`/modules`)

- `POST /modules`: registra módulos UltraLite con su código de registro (hasta 100), opcionalmente con Destination, atributos y cabeceras.
- `GET /modules` y `GET /modules/{ModuleId}`: lista y detalle. El parámetro `Fields` pide, entre otros: `FirstMessageTime`, `LastMessageTime`, `MessageCount`, `DailyAverageMessages`, `TxSuccessRate`, `RxSuccessRate`, `Location`, `SDKVersion`, `BuildTime`, `Status`, `SerialNumber`. `UnixTime=true` devuelve marcas Unix.
- `PUT /modules/{ModuleId}/status`: `active` o `inactive`.
- `DELETE /modules/{ModuleId}`: marca como borrado; se revierte registrándolo otra vez.
- `PUT /modules/{ModuleId}/attributes` y `.../headers`.

Uso posible en el proyecto: consultar `LastMessageTime` y `DailyAverageMessages` por módulo sirve para la alerta de dispositivos que dejan de reportar (S-11), sin depender solo de los mensajes que llegan.

## Access Times (`GET /access-times`)

Verificado el 11 de noviembre de 2026 con el token real; coincide con la pantalla «UltraLite Access Times» de Device Manager. Parámetros: `latitude` y `longitude` (obligatorios), `service` (`service1` o `service2`), `direction` (`uplink`, `downlink`, `both`; por defecto `uplink`), `time_from` y `time_to` (Unix en segundos), `limit` (máximo 100), `sdk` (1 o 2). **Con `sdk=2` y service2 uplink, `time_from` y `time_to` son obligatorios** (si no, 400). Respuesta: arreglo de `{Start, End, Elevation, Direction}`.

Uso: `apps/api/src/modules/pasadas` pide los próximos 3 días con `service2`, `uplink`, `sdk=2`, guarda 15 min en memoria y expone `GET /api/pasadas/proxima`. Coordenadas del sitio en `SITE_LATITUDE` y `SITE_LONGITUDE` (`.env`). Una pasada solo dice que hay un satélite visible; no garantiza que el equipo envíe. Prueba manual: `node scripts/myriota-destination.mjs pasadas`.

## Lo que queda fuera

Device Control (mensajes de bajada): el proyecto es de solo lectura.
