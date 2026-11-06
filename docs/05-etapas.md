# 05. Etapas del proyecto

Tarea D6 del plan DES-PLN-2026-000. Versión borrador 0.1, 6 de noviembre de 2026.

- **Responsable de todas las etapas:** Diego Pesillo, desarrollador de software.
- **Duración del proyecto:** un mes, desde noviembre de 2026. Cierre propuesto: **viernes 4 de diciembre de 2026** (fecha por confirmar).
- **Alcance:** la arquitectura de [03-arquitectura.md](03-arquitectura.md) con el formato de [04-formato-del-mensaje.md](04-formato-del-mensaje.md). Dispositivo y red: UltraLite. El proyecto cuenta con el aval de Gerencia y con el kit de desarrollo.

## Etapas

| Etapa | Semana | Qué se hace | Entregable | Estado |
|---|---|---|---|---|
| 0. Arquitectura | 4 al 6 de noviembre | Entender Myriota, qué se reutiliza de Aquora, arquitectura y formato del mensaje | Documentos 01 a 05 y versión 0.1 revisada por el equipo | En curso |
| 1. Base y contratos | 9 al 13 de noviembre (5 días) | PostgreSQL local con Docker y migraciones. Usuarios, organizaciones, sitios y dispositivos en la base, con el alcance por organización en el login. Esquemas de `packages/contracts` (mensaje, lectura, frescura). Decodificador versión 1 con pruebas. Simulador con mensajes tardíos, repetidos y fuera de orden | Pruebas del decodificador y de la idempotencia en verde; el login lee de la base | Pendiente |
| 2. Ingesta y procesador | 16 al 20 de noviembre (4 días si el lunes 16 es festivo; confirmar) | `apps/ingest` con HTTPS, verificación del origen, límites y bandeja de entrada (S-03, S-04, S-14). `apps/worker` con cola, validación, dead letter, `latest_reading` y promedio por hora (S-05). Prueba de extremo a extremo con el simulador y con el kit | Un mensaje del simulador llega hasta la tabla de lecturas; los anómalos quedan en el dead letter | Pendiente |
| 3. API y tableros | 23 al 27 de noviembre (5 días) | `apps/api` de lectura con permisos por rol y por organización (S-07) y auditoría. Sondeo o SSE. Tableros web y Android con «hace cuánto se midió» y los estados de frescura | Un cliente ve solo los datos de su organización en la web y en Android | Pendiente |
| 4. Kiosco, seguridad y cierre | 30 de noviembre al 4 de diciembre (5 días) | Vista de kiosco con token de solo lectura. Revisión de los requisitos de prioridad alta (S-01 a S-09). Prueba de carga con 100 usuarios simultáneos. Despliegue del piloto. Documentación y cierre | Informe de revisión de seguridad, resultado de la prueba de carga y piloto publicado | Pendiente |

Las fechas son una propuesta. Cada etapa se confirma en el plan semanal correspondiente.

## Fuera de alcance de este mes

Notificaciones y recomendaciones personalizadas, mensajes de bajada, exportación de datos y actualización automática de la APK. La arquitectura los deja preparados (evento «lectura aceptada», tablas de avisos de Aquora como modelo).

## Dependencias

| Dependencia | De qué etapa | Estado |
|---|---|---|
| Qué se mide (energía, o temperatura y humedad) | 1 (catálogo y decodificador) | [COMPLETAR] |
| Frecuencia de envío del dispositivo (propuesta: cada 30 minutos) | 1 y 4 (frescura, límites y volumen) | [COMPLETAR] |
| Tipo de Destination (HTTP o AWS Lambda) y si admite secreto o firma | 2 (ingesta) | [COMPLETAR] |
| Dónde se aloja y el dominio (el cliente y la API deben ser del mismo sitio) | 4 (despliegue y cookies) | [COMPLETAR] |
| Retención de lecturas y quién exporta | 2 (volumen) y 4 | [COMPLETAR] |
| Concepto de Legal sobre la Ley 1581 de 2012 | 4 (privacidad, S-13) | [COMPLETAR] |

## Riesgos

| Riesgo | Efecto | Cómo se reduce |
|---|---|---|
| Con UltraLite, un mensaje real tarda una mediana de 4 h y hasta 31 h | Probar de extremo a extremo con el dispositivo real es lento | Desarrollar con el simulador y probar con el dispositivo en paralelo, sin esperar la respuesta |
| Un solo desarrollador para las cuatro etapas | Un atraso mueve el cierre | Cierre de la semana con el avance real; si se pierden más de 10 puntos, se decide ese día qué pasa a la etapa siguiente |
| El reloj del dispositivo no es confiable | La hora del dato (`ts`) sería falsa | Comprobarlo con el dispositivo en la etapa 1; si falla, guardar y marcar ambas horas |
| El Destination HTTP no admite secreto ni firma | La verificación del origen queda más débil | Ruta secreta y lista de direcciones, o AWS Lambda |
