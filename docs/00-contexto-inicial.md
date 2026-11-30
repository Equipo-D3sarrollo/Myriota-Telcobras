# 00. Contexto inicial (archivo histórico)

> Copia del `CLAUDE.md` tal como estaba antes del empalme del 30 de noviembre de 2026. Se conserva por el análisis de Aquora y los datos de Myriota verificados al comienzo. **Parte quedó desactualizada** (por ejemplo, «temperatura y humedad»). Lo vigente está en `CLAUDE.md` y `docs/empalme.md`.

---

# Myriota (producto: Solora)

**Solora** (nombre del producto desde el 25 de noviembre de 2026, con favicon en `apps/app/public/favicon.png`) es la web y app Android que monitorea la energía solar de escuelas y kioscos rurales con equipos que transmiten por la red satelital de Myriota. Myriota es el proveedor (red y FlexSense), no el producto: en la interfaz el nombre es Solora; «Myriota» solo nombra la red. El nombre interno del código (`@myriota/*`, base, repositorio) no cambió. Proyecto de TELCOBRAS S.A.S. (Cali, Colombia). La primera versión de este archivo hablaba de temperatura y humedad; lo que se medirá es energía (medidor e inversor por RS-485).

Fuente de este archivo: `docs/DES-INF-2026-000_Aquora-a-Myriota_v1.1.pdf` (3 de noviembre de 2026). El informe es una revisión documental: no se probó ningún sistema y no se revisó código ni dispositivo de Myriota. Lo marcado `[COMPLETAR]` es un dato desconocido; no lo inventes, pregúntalo.

## Estado

El estado actual y el registro por fecha están en `docs/bitacora.md`; instalación y módulos, en `README.md`. Al terminar una jornada con cambios, anótala en la bitácora (sin claves ni IP del servidor).

Hecho: login y roles, API de lecturas e informes, pantallas web y Android, ingesta y worker, despliegue con Docker, simulador y prueba RS-485 → satélite. Red confirmada: **UltraLite** (FlexSense `00fabf525b`, 4 mensajes/día con el firmware tracker, demora real de 1 a 5 h). Cuerpo del POST de Myriota confirmado (`docs/referencia/myriota-api.md`). Pendiente: desplegar en el servidor, dominio, mapa de registros Modbus del medidor y decodificador de energía.

## Stack y estructura

Monorepo npm como Aquora. Web y app Android salen del mismo código (Expo).

- `apps/api`: NestJS 12 + zod. Login en `src/modules/auth` (Argon2id con pepper, JWT 8 h, rate limit 10/min en login). Sesión web por cookie httpOnly + SameSite=Strict (S-09); la app nativa recibe el token en el cuerpo (cabecera `X-Client: native`) y lo guarda en SecureStore. Usuarios en PostgreSQL (tabla `usuarios`, `apps/api/db/001_usuarios.sql`); el admin inicial se siembra desde `SEED_USER_*` si su correo no existe. Roles (18 de noviembre de 2026): `admin` (todo), `usuario` (escuela o kiosco: ve y descarga solo los dispositivos asignados) y `cnm` (Centro Nacional de Monitoreo: ve y descarga todo, no gestiona). `@Roles` en `JwtAuthGuard`; alcance con `puedeVer`; los cambios por cookie exigen `X-Requested-With`.
- `apps/app`: Expo SDK 58 + expo-router, `Stack.Protected` para separar `(auth)` de `(app)`. Tema claro/oscuro en `constants/theme.ts`; las pantallas no usan hex sueltos. Diseño guiado por la skill `ui-ux-pro-max`: paleta "dark tech + status" para IoT, objetivos táctiles de 48 px.

Datos de prueba: con `npm run dev` corriendo, `npm run simular -- --historia 48` manda a la ingesta local mensajes falsos con formato real de Myriota (dispositivos `aaaaaa000N`, a veces repetidos, tardíos o inválidos). Solo envía a localhost; quien desarrolla trabaja con su base local y su propio `.env`, nunca con el de producción.

Comandos desde la raíz: `npm run dev:api`, `npm run web`, `npm run dev:app`, `npm test`, `npm run typecheck`. Copia `.env.example` a `.env` y rellénalo (pepper y `SEED_USER_*`) antes de arrancar la API. En un dispositivo físico cambia `extra.apiBaseUrl` de `apps/app/app.json` por la IP LAN de la API.

Regla heredada de Aquora: antes de escribir código Expo, lee la documentación versionada en https://docs.expo.dev (la API cambió).

## Origen: Aquora

Aquora (repo `monitor-ptap`, rama `yosh`, commit `076ff03`) es el monitor de 16 plantas de agua potable por OPC UA. Está en `C:\Users\diego\Desktop\Mis_Proyectos\Aquora\monitor-ptap-pruebas-aquora` (su `docs/` tiene la arquitectura, `SEGURIDAD_FRONTEND.md`, `CATALOGO_ERRORES.md` y `SECURITY_FINDING_P0.md`). De 17 piezas revisadas, 12 se llevan (8 casi sin cambios, 4 adaptadas) y 5 no.

## Supuestos

- El dispositivo transmite por la red satelital de Myriota y los datos llegan al servidor desde Myriota Cloud. Por confirmar.
- Solo lectura. HyperPulse admite mensajes de bajada; si se usan, el riesgo de seguridad sube.

## Diferencias frente a Aquora

| Aspecto | Aquora | Myriota |
|---|---|---|
| Llegada del dato | El backend abre la conexión al PLC y se suscribe | Myriota Cloud llama a un Destination (HTTP o AWS Lambda, según el buscador). Con HTTP el servidor recibe peticiones desde fuera |
| Latencia | Segundos | Hasta 35 min por satélite en HyperPulse (10-60 s por red celular), medidos del dispositivo al backend del cliente: "casi tiempo real". El informe decía 30 min; la página de HyperPulse dice 35 |
| Mensaje | Arreglos completos del PLC | Hasta 250 bytes, binario, con decodificador propio |
| Persistencia | No guarda telemetría | Necesita histórico: almacén de series de tiempo (tecnología y retención por decidir) |
| Control | Mando de electroválvulas | Solo lectura por ahora; HyperPulse admite mensajes de bajada de hasta 250 B |
| Interfaz | App Expo/React Native | Web: Expo web o app propia (por decidir) |

## Arquitectura propuesta

Dispositivo IoT → red satelital Myriota → Myriota Cloud → Destination HTTP → ingesta y decodificador (HTTPS + verificación del origen) → validación y calidad (esquema, rango, hora, dead letter) → series de tiempo → API REST + tiempo real (JWT, permisos, auditoría) → web.

### Reglas que se heredan

1. El tablero no miente. Un dato congelado se ve congelado; un valor sin calidad no se muestra como número.
2. La hora es la del dispositivo, nunca la de llegada. Si el mensaje no trae hora confiable, se guardan ambas y se marca la diferencia.
3. Nada se pierde en silencio. Lo anómalo va al dead letter y es consultable.
4. La web solo recibe datos de dominio, nunca la carga cruda del dispositivo.

### Regla que no se hereda

Aquora prohíbe persistir telemetría. Myriota debe hacerlo. Decidir retención, si se agregan datos (promedio por hora) y quién puede exportarlos. El "Message store" de Myriota sirve de respaldo, no como histórico: borra sin aviso los mensajes de más de 4 semanas.

### Pieza nueva: decodificador

Convierte los bytes en magnitudes con unidad. Vive en un archivo de configuración versionado (como el mapeo de Aquora, `opc_mapping.json`). Rechaza mensajes con longitud o versión desconocida. Cada mensaje puede llegar repetido: guardar de forma idempotente.

## Datos verificados de Myriota

Verificados el 3 de noviembre de 2026 contra myriota.com y la ayuda de soporte (algunas páginas de soporte dieron 403; se usó el resumen del buscador).

- Destinations soportados: AWS Lambda y HTTP. Hay un Message Store en AWS preconfigurado.
- Destination HTTP: un mensaje por POST. El payload trae timestamp epoch Unix, `TerminalId` (Module ID) y el mensaje como cadena hex (fuente: guía de Myriota para Azure IoT Central).
- HyperPulse: uplink y downlink de hasta 250 bytes; cola de hasta 20 mensajes en RAM que se pierde al reiniciar; si se llena, el nuevo pisa al más viejo.
- API Cloud: `https://api.myriota.com/v1`, solo HTTPS, JWT en la cabecera `Authorization`. El JWT normal dura 1 h; se puede crear un token de larga duración en Device Manager para servidor a servidor. Myriota no guarda los tokens.
- Seguridad: enlace cifrado y autenticado, "zero trust" y cifrado de extremo a extremo opcional. Son afirmaciones del proveedor; el whitepaper no nombra algoritmos ni gestión de claves.
- El Destination HTTP admite `SignData` (mensajes firmados) y cabeceras propias (secreto compartido); la API permite inyectar un mensaje de prueba (`POST /destinations/message`). Cuerpo del POST confirmado el 10 de noviembre de 2026 (`Data` es un JSON en cadena con `Packets`; ver `docs/referencia/myriota-api.md`). Sin confirmar: cómo se verifica la firma, política de reintentos, confirmación de entrega.

## Piezas de Aquora

Se llevan casi sin cambios (esfuerzo bajo salvo donde se indica):

1. Autenticación y permisos (`modules/auth`, `@ptap/shared`): JWT de 8 h, Argon2id con pepper, rol fijado por el servidor. El alcance por planta pasa a dispositivo o sitio.
2. Endurecimiento HTTP (`http-hardening.config.ts`): helmet, límite de peticiones (10/min login, 300/min resto), CORS con lista, zod estricto. Protege también el punto de entrada de Myriota Cloud.
3. Auditoría (`infrastructure/audit`): accesos permitidos y denegados, verificación de integridad.
4. Gateway de tiempo real (`connectivity.gateway.ts`): Socket.IO con JWT en el saludo y cierre al salir.
5. Observabilidad: logs JSON con pino, métricas Prometheus en `/metrics`.
6. Puerto, adaptador y simulador (`ConnectivityAdapter`, `SimulatorBridgeAdapter`), esfuerzo medio: llevar el patrón. El simulador permite desarrollar sin satélite, con mensajes tardíos y repetidos. Solo se escribe el adaptador de Myriota (punto de entrada HTTP y decodificador).
7. Dead letter (`dead-letter.buffer.ts`): cola de lecturas anómalas consultable por admin.
8. Pruebas, catálogo de errores y runbook (`apps/api/test`, `docs/`): ejecutor nativo de Node, código por falla.

Se adaptan (esfuerzo medio):

9. Frescura por origen (`liveness.tracker.ts`): estados `live`, `idle`, `stale`, `unknown`. Umbrales según el intervalo de envío de cada dispositivo, no los de Aquora.
10. Calidad del dato (`quality.evaluator.ts`): rangos del sensor (p. ej. humedad 0-100 %).
11. DTO con calidad y hora de origen (`plant-snapshot.dto.ts`): "planta" pasa a "dispositivo", "señal" a "magnitud".
12. Componentes y hooks de la app (`LiveBadge`, `ConnectionBanner`, `OfflineNotice`, `GaugeCard`, `Skeleton`, `useSnapshot`, `last-snapshot-store`): "hace cuánto se midió" es protagonista.

No se llevan: máquina de estados/watchdog/heartbeat del PLC, cliente OPC UA y motor de mapeo (solo la idea de config para el decodificador), mando de válvulas (modelo a seguir si Myriota envía órdenes), avisos push FCM (posponer), lógica de plantas/tanques/reportes PTAP.

Si la web usa Expo: el `AGENTS.md` de Aquora exige leer la documentación versionada (v56) antes de escribir código. Esa regla se hereda.

## Seguridad

Superficies de ataque: dispositivo, canal, servidor, web. Myriota documenta controles propios para las dos primeras (enlace cifrado y autenticado, AES-CBC-256 con claves únicas por módulo; afirmaciones del proveedor, sin verificar). Telcobras responde por la frontera: el punto de entrada que Myriota Cloud llama, el token JWT de la API de Myriota y la sesión de la web.

Los requisitos de prioridad alta (S-01 a S-09) son obligatorios antes de publicar.

| ID | Prio | Requisito |
|---|---|---|
| S-01 | Alta | Cada módulo con identidad y claves propias (las da Myriota). Cuentas de Device Manager con contraseña robusta y 2FA si existe |
| S-02 | Alta | Firmware con actualización remota firmada o procedimiento documentado; canal de reporte de vulnerabilidades |
| S-03 | Alta | Destination HTTP solo por HTTPS (TLS 1.2 mínimo), certificado válido, sin puertos en claro |
| S-04 | Alta | Verificar origen con secreto o firma si el Destination lo permite, límite de peticiones, rechazar dispositivos no registrados |
| S-05 | Alta | Validar longitud, versión, rango y hora; guardar idempotente; descartes al dead letter con motivo |
| S-06 | Alta | Límite de intentos en el login y Argon2id |
| S-07 | Alta | Permisos por rol y alcance por dispositivo en cada endpoint; el servidor fija el rol |
| S-08 | Alta | WebSocket con JWT en el saludo, cierre al salir, orígenes permitidos (nunca `*`) |
| S-09 | Alta | Sesión en cookie httpOnly, Secure, SameSite, CSP, sin innerHTML, sin source maps en producción, X-Frame-Options: DENY, protección CSRF |
| S-10 | Media | Secretos fuera del código y del paquete web, con rotación; usuario de BD con mínimo privilegio; respaldos cifrados |
| S-11 | Media | Auditoría de accesos, registro de fallos de autenticación, alertas por dispositivos que dejan de reportar |
| S-12 | Media | Auditoría de dependencias en CI que bloquee severidad alta; lista cerrada de paquetes con scripts de instalación |
| S-13 | Media | Privacidad: recolectar lo necesario, definir retención, Ley 1581 de 2012 (habeas data); concepto de Legal pendiente |
| S-14 | Media | Disponibilidad: tamaño máximo de petición (250 B), cola de entrada, límite por dispositivo; política de reintentos de Myriota por confirmar |

### Lecciones de Aquora

- P0-OPCUA-001: servidor de datos sin autenticación ni cifrado. Un punto de entrada público nunca queda sin comprobar quién llama. En Myriota es el Destination.
- FRT-04: JWT en localStorage legible por XSS. Myriota usa cookie httpOnly desde el primer día.
- FRT-01 y FRT-03: socket abierto tras cerrar sesión y CORS abierto. Construirlo bien desde el inicio.
- Funcionó: auditar accesos denegados, esquemas estrictos que rechazan campos de más y registrar todo lo anómalo.

### Marcos de referencia

ETSI EN 303 645 (solo IoT de consumo; clasificar el dispositivo), OWASP IoT Top 10 (2018), documentación de seguridad de Myriota, guías MQTT (solo si hay broker propio).

## Pendientes (`[COMPLETAR]`)

- Tipo de Destination (HTTP o AWS Lambda). La red es UltraLite (confirmado el 6 de noviembre de 2026).
- Cómo se verifica la firma del Destination HTTP, su política de reintentos y la confirmación de entrega.
- Formato del mensaje de 250 bytes y decodificador.
- Tecnología de series de tiempo y retención.
- Expo web o aplicación web propia.
- Clasificación del dispositivo (consumo o industrial) y 2FA en Device Manager.
- Si se usarán mensajes de bajada.
- Concepto de Legal sobre la Ley 1581 de 2012.
- Responsables y fechas del plan de acciones.

## Próximos pasos

1. Cerrar los datos faltantes.
2. Montar el esqueleto con las piezas 1 a 8 de Aquora y arrancar con el simulador.
3. Asegurar el punto de entrada (S-03 a S-05) antes del primer mensaje real.
4. Revisión de seguridad antes de publicar, con los requisitos de prioridad alta como criterio de salida.
