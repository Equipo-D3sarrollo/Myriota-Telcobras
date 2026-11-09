# 04. Formato del mensaje

Tarea D5 del plan DES-PLN-2026-000. Versión borrador 0.1, 6 de noviembre de 2026. Actualizado el 9 de noviembre de 2026.

Red confirmada: **UltraLite** (6 de noviembre de 2026). Fuente de los límites: [01-myriota.md](01-myriota.md).

## Alcance de este formato

Este formato es una **propuesta para firmware propio** (Flex-SDK). El FlexSense sale de fábrica con la aplicación «tracker», que envía ubicación y temperatura interna 4 veces al día en el formato de Myriota, no en este. Mientras el equipo tenga el firmware de fábrica, el decodificador debe usar el parser de Myriota (Device Manager, «Download Binaries»). Primero hay que leer un mensaje real para conocer su formato. Detalles del equipo en [01-myriota.md](01-myriota.md).

### Formato real del firmware de fábrica (tracker)

Fuente: `Flex-Reference-Applications` de Myriota (`001_tracker`, README y `unpack.py`), verificado con mensajes reales del equipo `00fabf525b`. Todo en little-endian.

| Bytes | Campo | Tipo |
|---|---|---|
| 0 | Secuencia | uint8 |
| 1 a 4 | Hora UTC (epoch) | uint32 |
| 5 a 8 | Latitud × 1e7 | int32 |
| 9 a 12 | Longitud × 1e7 | int32 |
| 13 a 14 | Temperatura × 100 (°C) | int16 |
| 15 a 16 | Batería (mV), solo desde la v1.6.0 | int16 |

El equipo (aplicación 1.4.1) envía 15 B y los completa hasta 20 B con `0xCC`; no hay byte de versión, así que se distingue por el relleno. Sin fix GPS llega latitud 0 y una longitud sin sentido: se guarda la lectura sin ubicación. El decodificador está en `packages/contracts/src/tracker.ts`, con pruebas sobre mensajes reales.

## 1. Objetivo y límites

Un mensaje de subida lleva una marca de tiempo del dispositivo, un número de secuencia y hasta cuatro mediciones, en **20 bytes**. Ese es el tamaño que Myriota recomienda en UltraLite: es el más eficiente en batería y el que mejor oportunidad tiene de llegar rápido.

| Límite | Valor | Fuente |
|---|---|---|
| Tamaño recomendado | 20 B (se aceptan de 20 a 1.500 B) | Message Management |
| Demora | Mediana de 4 h; el 90 % llega en 8 h (20 a 399 B) | Message Latency |
| Vida máxima del mensaje | 31 h; si no sale en ese plazo, se deja de intentar | Message Latency |
| Datos por día | 1,5 kB. Confirmado por el manual del FlexSense | Manual FlexSense, «Sending Messages» |
| Acuse, orden y secuencia | No hay acuse, no se garantiza el orden y Myriota no agrega secuencia | Message Management |

Por eso el mensaje lleva su propia marca de tiempo y su propia secuencia.

## 2. Qué llega al servidor

Con el Destination HTTP, Myriota envía un POST por mensaje con la marca de tiempo del paquete, el `TerminalId` del módulo y el mensaje como cadena hexadecimal. Los 20 bytes llegan como **40 caracteres hexadecimales**. `apps/ingest` guarda ese contenido sin decodificarlo y `apps/worker` lo decodifica según este documento.

## 3. Formato versión 1 (20 bytes)

Todos los números van en orden de bytes de red (big-endian).

| Bytes | Campo | Tipo | Descripción |
|---|---|---|---|
| 0 | `version` | uint8 | Versión del formato. Hoy vale `1` |
| 1 a 4 | `ts` | uint32 | Hora de la medición en el dispositivo, en segundos desde 1970 (UTC) |
| 5 a 6 | `seq` | uint16 | Contador de mensajes del dispositivo. Vuelve a 0 después de 65.535 |
| 7 | `flags` | uint8 | Bits de estado (ver sección 4) |
| 8 a 10 | `m1` | uint8 + int16 | Primera medición: id de magnitud y valor |
| 11 a 13 | `m2` | uint8 + int16 | Segunda medición |
| 14 a 16 | `m3` | uint8 + int16 | Tercera medición |
| 17 a 19 | `m4` | uint8 + int16 | Cuarta medición |

Cada medición ocupa 3 bytes: 1 byte con el **id de la magnitud** y 2 bytes con el **valor entero con signo** (int16). El valor real es `valor × escala`, y la escala sale del catálogo de la sección 5. Un id `0x00` es relleno: esa posición no lleva medición.

El primer byte es la versión para poder cambiar el formato sin romper los mensajes ya enviados. El decodificador rechaza cualquier versión que no conozca.

## 4. Banderas (`flags`)

| Bit | Significado |
|---|---|
| 0 | Batería baja |
| 1 | Falla de un sensor (el valor de esa medición no es confiable) |
| 2 a 7 | Reservados. Deben ir en 0 |

## 5. Catálogo de magnitudes

Vive en un archivo de configuración versionado (`message-format.v1.json`, en `packages/contracts`), no en el código. El decodificador lo lee. Agregar una magnitud no cambia la versión del formato.

| Id | Magnitud | Unidad | Escala | Rango válido | Estado |
|---|---|---|---|---|---|
| `0x00` | Relleno | | | | Definido |
| `0x01` | Temperatura | °C | 0,01 | [COMPLETAR según el sensor] | Propuesta |
| `0x02` | Humedad relativa | % | 0,01 | 0 a 100 | Propuesta |
| `0x03` | Batería | V | 0,001 | [COMPLETAR según el módulo] | Propuesta |
| `0x10` a `0x1F` | Reservados para magnitudes de energía | | | | [COMPLETAR] |

Qué se mide está por confirmar: el plan de la semana habla de energía y los documentos del proyecto, de temperatura y humedad. El catálogo deja ids reservados para ambos casos.

## 6. Ejemplo armado y leído a mano

Mensaje del 6 de noviembre de 2026, 10:00:00 UTC, secuencia 1234, sin banderas, con temperatura 24,37 °C, humedad 61,20 % y batería 3,612 V.

| Campo | Valor real | Entero | Bytes (hex) |
|---|---|---|---|
| `version` | 1 | 1 | `01` |
| `ts` | 2026-11-06 10:00:00 UTC | 1793959200 | `6AEDA520` |
| `seq` | 1234 | 1234 | `04D2` |
| `flags` | ninguna | 0 | `00` |
| `m1` | Temperatura 24,37 °C | id `01`, 2437 | `01 0985` |
| `m2` | Humedad 61,20 % | id `02`, 6120 | `02 17E8` |
| `m3` | Batería 3,612 V | id `03`, 3612 | `03 0E1C` |
| `m4` | Relleno | id `00`, 0 | `00 0000` |

Mensaje completo (40 caracteres hexadecimales):

```
016AEDA52004D2000109850217E8030E1C000000
```

**Lectura a mano:** `01` es la versión 1. `6AEDA520` en decimal es 1.793.959.200, que es el 6 de noviembre de 2026 a las 10:00:00 UTC. `04D2` es 1.234. `01 0985` se lee como id `01` (temperatura) y valor `0985` = 2.437, que por la escala 0,01 da 24,37 °C. Lo mismo para `02 17E8` = 6.120 × 0,01 = 61,20 % y `03 0E1C` = 3.612 × 0,001 = 3,612 V.

Este ejemplo se armó y se decodificó con un script de comprobación (20 bytes, versión 1, valores recuperados sin pérdida).

## 7. Reglas del decodificador

Cada fallo va al **dead letter** con su motivo. Nada se descarta en silencio.

| Regla | Si falla |
|---|---|
| La longitud es exactamente 20 B para la versión 1 | `LONGITUD_INESPERADA` |
| La versión es conocida | `VERSION_DESCONOCIDA` |
| Los bits reservados de `flags` están en 0 | `FLAGS_RESERVADOS` |
| Cada id de magnitud existe en el catálogo | `MAGNITUD_DESCONOCIDA` |
| Cada valor está dentro del rango de su magnitud | `FUERA_DE_RANGO` |
| `ts` no está en el futuro (con tolerancia de reloj) | `HORA_FUTURA` |
| `TerminalId` está registrado | `DISPOSITIVO_NO_REGISTRADO` |

**Hora del dato.** La hora válida es `ts`, la del dispositivo. La hora de llegada se guarda aparte. Si la diferencia entre ambas supera la vida máxima del mensaje (31 h), se marca la lectura como retrasada. El tablero muestra la hora del dato, no la de llegada.

**Idempotencia.** La clave de un mensaje es `TerminalId` + `ts` + `seq`. Si ya existe, no se vuelve a guardar. Myriota elimina duplicados en su nube, pero no lo garantiza.

**Huecos y orden.** Los mensajes pueden llegar en otro orden. La secuencia sirve para detectar mensajes que faltan, comparando dentro de una ventana, porque vuelve a 0 después de 65.535.

## 8. Frecuencia de envío

Con 20 B por mensaje y 1,5 kB por día (manual del FlexSense) caben como máximo 75 mensajes diarios por dispositivo. Propuesta: **un mensaje cada 30 minutos**, es decir 48 mensajes y 960 B al día. Deja margen bajo el límite y no sobrecarga la cola del módulo (24 espacios). La frecuencia final es una decisión del proyecto: [COMPLETAR].

## 9. Frescura con UltraLite (propuesta a validar con el dispositivo)

Con demoras de horas, «hace cuánto se midió» se calcula con `ts`. Umbrales provisionales, con un mensaje cada 30 minutos:

| Estado | Condición (ahora − `ts` de la última lectura) |
|---|---|
| `live` | Hasta 8,5 h (8 h del 90 % de los mensajes más un intervalo de envío) |
| `late` | Entre 8,5 h y 31,5 h (hasta la vida máxima del mensaje más un intervalo) |
| `frozen` | Más de 31,5 h: el mensaje ya no se reintenta |
| `unknown` | Nunca ha llegado un mensaje |

Estos umbrales se ajustan al medir las demoras reales del dispositivo.

## 10. Pendientes

- Confirmar qué se mide y completar el catálogo (ids de energía, rangos y escalas).
- Confirmar la versión del Flex-SDK del equipo (imagen v2.1.2). Los mensajes de más de 20 B piden SDK 2.3.0 o superior.
- Decidir si basta el firmware de fábrica o si se programa firmware propio con este formato.
- Confirmar con el dispositivo real que el módulo puede armar este mensaje y su reloj es confiable (de ello depende `ts`).
- Definir la tolerancia de reloj para `HORA_FUTURA`.
