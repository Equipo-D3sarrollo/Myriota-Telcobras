# ADR 002: Entrada de mensajes

- **Estado:** Propuesta. La red del dispositivo es UltraLite (confirmado el 6 de noviembre de 2026). Falta confirmar si el Destination admite secreto o firma.
- **Fecha:** 5 de noviembre de 2026
- **Tarea del plan:** D4

## Contexto

Myriota Cloud entrega cada mensaje a un Destination: HTTP (un mensaje por POST, con marca de tiempo, `TerminalId` y el mensaje en hexadecimal) o AWS Lambda. El punto de entrada HTTP recibe peticiones desde Internet.

Lo que se sabe de la red, según los artículos de soporte (resúmenes del buscador, sin confirmar en el SLA):

- Myriota Cloud elimina los duplicados antes de reenviar, pero no lo presenta como garantía.
- No hay acuse, no se garantiza el orden y Myriota no agrega número de secuencia.
- En UltraLite la demora es de horas; en HyperPulse, de minutos.
- Se desconoce la política de reintentos del Destination HTTP.

Aquora enseñó que un punto de entrada público nunca queda sin comprobar quién llama (P0-OPCUA-001).

## Decisión

1. **Ingesta separada** (`apps/ingest`). Un solo endpoint, sin lógica de negocio. No decodifica.
2. **Orden de trabajo:** verificar origen → validar tamaño y forma → guardar el mensaje crudo en una bandeja de entrada de forma idempotente → encolarlo → responder 2xx. Si el guardado falla, se responde con error para que Myriota pueda reintentar.
3. **Procesamiento aparte** (`apps/worker`). Toma de la cola, decodifica con un archivo de configuración versionado, valida longitud, versión, rango y hora, y escribe la lectura o la manda al dead letter con el motivo. La cola vive en PostgreSQL (pg-boss) para no sumar otro servicio.
4. **Idempotencia:** clave `TerminalId` + marca de tiempo + huella del contenido. Aunque Myriota elimine duplicados, se supone que pueden llegar repetidos.
5. **Verificación del origen (S-04):** secreto o firma si el Destination lo permite. Si no, una ruta secreta y una lista de direcciones, si Myriota las publica. Solo se aceptan `TerminalId` registrados.
6. **Transporte (S-03):** solo HTTPS, TLS 1.2 o superior, certificado válido.
7. **Límites (S-14):** en hexadecimal el mensaje ocupa el doble. El formato versión 1 son 20 B (40 caracteres) y UltraLite admite hasta 1.500 B (3.000 caracteres). Cuerpo máximo propuesto: 4 KB, que cubre el máximo de la red con el JSON. Límite de peticiones por dispositivo y por origen. Ver [04-formato-del-mensaje.md](../04-formato-del-mensaje.md).
8. **Hora:** la del dispositivo. La de llegada se guarda aparte y se marca la diferencia. El mensaje debe llevar marca de tiempo o secuencia propia, porque Myriota no la agrega.
9. **Nada se pierde en silencio:** lo anómalo va al dead letter en la base y es consultable por un administrador.

## Alternativas descartadas

- **Decodificar dentro de la petición.** Una falla del decodificador haría perder mensajes. Con la bandeja de entrada, el mensaje crudo queda a salvo y se puede reprocesar si cambia el decodificador.
- **Ingesta dentro de la API.** Mezcla la entrada pública con el tablero (ver ADR 001).
- **Leer el Message Store de Myriota en lugar de recibir el POST.** Borra sin aviso los mensajes de más de 4 semanas y no es para producción.
- **Cola externa (Redis, SQS).** Un servicio más que operar. Se reconsidera si el volumen lo pide.

## Consecuencias

- La ingesta no cambia con el formato del mensaje. Solo cambia el worker y `packages/contracts`.
- Si el Destination es AWS Lambda, la ingesta se reemplaza por una función que escribe en la misma bandeja.
- Pendiente de confirmar con Myriota: firma o secreto del Destination, política de reintentos y confirmación de entrega.
