# 01. Myriota: qué limita el diseño

Tarea D1 del plan DES-PLN-2026-000. Fecha: 4 de noviembre de 2026. Actualizado el 9 de noviembre de 2026.

Red del dispositivo: **UltraLite**, confirmado el 6 de noviembre de 2026. La empresa ya cuenta con el dispositivo y el kit de desarrollo.

## Fuentes y límites de esta revisión

- Manual «Myriota FlexSense User Guide» (ORI9001-04, julio de 2025), entregado con el dispositivo. Es la fuente de la sección «El dispositivo: FlexSense» y del tope diario de 1,5 kB.
- Artículos de `support.myriota.com` (Message Management, Message Latency, Downlink, Message Store) y `myriota.com/developers`.
- El sitio de soporte respondió 403 a la lectura automática, así que las cifras salen de resúmenes del buscador del 4 de noviembre de 2026. Ningún artículo se leyó completo. Se confirman en el artículo y en el SLA antes de citarlas fuera del equipo.

## Lo que limita el diseño (UltraLite)

| Dato | Valor |
|---|---|
| Tamaño del mensaje de subida | 20 B recomendados (los más eficientes en batería); se aceptan de 20 a 1.500 B |
| Demora de subida | Mediana de 4 h. El 90 % llega en 8 h (20 a 399 B), 12 h (400 a 799 B) o 24 h (800 a 1.500 B) |
| Vida máxima de un mensaje | 31 h; si no sale en ese plazo, se deja de intentar |
| Cola en el módulo | 24 espacios |
| Datos por día | 1,5 kB. Confirmado por el manual del FlexSense. Un solo mensaje puede llegar a ese tope, pero tarda hasta 24 h y solo se permite uno al día |
| Mensajes mayores de 20 B | Soportados con Flex SDK 2.3.0 o superior. Hasta 500 B mantienen la demora de los de 20 B; por encima, la demora sube. Más tamaño gasta más batería (manual del FlexSense) |
| Mensaje de bajada | Control de dispositivo: 100 B, uno por dispositivo cada 24 h. Mediana de 24 h y 90 % en 36 h. No es en tiempo real |

## El dispositivo: FlexSense

Datos del manual y de la pantalla de información del equipo (aplicación FlexAssist, 9 de noviembre de 2026).

| Dato | Valor |
|---|---|
| Modelo | FlexSense FS-S-2A, red UltraLite |
| Serie del equipo | `01FA25370027`. El prefijo `01` indica la versión con alimentación por cable (12 a 24 V CC) |
| Versiones | Aplicación 1.4.1, imagen v2.1.2, firmware BLE v1.1.0. Falta confirmar a qué versión del Flex-SDK equivale la imagen (los mensajes grandes piden SDK 2.3.0 o superior) |
| Alimentación | 2 o 4 pilas de litio AA (3 a 3,6 V). Con 4 pilas dura hasta 5 años. Aun con alimentación por cable necesita mínimo 2 pilas para encender. No sirven alcalinas, recargables ni Li-SOCl2 |
| Firmware de fábrica | Aplicación de referencia «tracker»: ubicación y temperatura interna, 4 veces al día, en el formato de Myriota |
| Entradas | 1 analógica (4-20 mA o 0-10 V), 2 digitales (la 2 cuenta pulsos), 1 serie (RS-232 o RS-485), 1 I2C, salida de alimentación para sensores (máx. 25 mA) |
| Configuración | Aplicación FlexAssist (Bluetooth, iOS y Android) y DeviceAssist (USB-C, para registrar y reprogramar) |
| Registro | En Device Manager, con el código de registro del equipo. El Destination inicial puede ser «Myriota Message Store» |
| Firmware propio | Con el Flex-SDK. Los binarios de referencia y sus parsers se descargan en Device Manager, menú «Download Binaries» |
| Instalación | Antena hacia el cielo, a la intemperie, sin metal ni concreto cerca |

El código de registro y el identificador del módulo no se suben al repositorio.

## Entrega

- **Sin acuse:** el módulo envía a ciegas. Un mensaje puede transmitirse varias veces en pasadas distintas para subir la probabilidad de llegada; el objetivo es más de 90 %.
- **Duplicados:** si llegan copias a la red de Myriota, Myriota Cloud las elimina antes de reenviar al Destination. El artículo no lo presenta como garantía.
- **Orden:** los mensajes pueden llegar en otro orden del programado y Myriota no agrega número de secuencia. Si se necesita orden o detectar huecos, la marca de tiempo o la secuencia van dentro del mensaje.
- **Cola llena:** sobrecargar la cola baja la probabilidad de llegada y sube la pérdida.
- **Almacén de mensajes de Myriota:** borra sin aviso los mensajes de más de 4 semanas y no es para producción. El histórico vive en la base de Telcobras.

## Destinations

Soportados: HTTP (un mensaje por POST, con marca de tiempo, `TerminalId` y el mensaje en hexadecimal) y AWS Lambda. Según la API de Myriota ([referencia](referencia/myriota-api.md)), el Destination HTTP admite `SignData` (mensajes firmados) y cabeceras propias, que sirven de secreto compartido. Sin confirmar: cómo se verifica la firma, el cuerpo exacto del POST, política de reintentos y confirmación de entrega.

## Diferencia con HyperPulse

HyperPulse es otra red de Myriota con cifras distintas: mensajes de hasta 250 B, demora anunciada de hasta 35 minutos por satélite (de 10 a 60 segundos por red celular) y bajada de hasta 250 B. **No aplica a este dispositivo.** Algunos documentos anteriores del proyecto (el informe DES-INF-2026-000 v1.1 y el informe de arquitectura) usan cifras de HyperPulse y deben leerse con las de esta página.

## Consecuencias para el diseño

- Los datos llegan con horas de demora y fuera de orden: el tablero muestra la hora de la medición, no la de llegada.
- El mensaje debe caber en 20 B y llevar su propia marca de tiempo y secuencia: ver [04-formato-del-mensaje.md](04-formato-del-mensaje.md).
- Con el firmware de fábrica el equipo no envía nuestro formato de 20 B. Hay que leer un mensaje real y usar el parser de Myriota, o programar firmware propio.
- Un dispositivo se considera congelado después de la vida máxima del mensaje (31 h) más un intervalo de envío.
- Con demoras de horas, el tiempo real por SSE aporta poco: basta un sondeo cada pocos minutos.
- La bajada (un mensaje de 100 B por día, con mediana de 24 h) no sirve para mando en vivo.
