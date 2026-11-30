# Myriota (producto: Solora)

**Solora** es la web y app Android de TELCOBRAS S.A.S. (Cali, Colombia) para monitorear la energía solar de escuelas y kioscos rurales con equipos que transmiten por la red satelital de Myriota. Myriota es el proveedor (red y dispositivo FlexSense), no el producto: en la interfaz el nombre es Solora y «Myriota» solo nombra la red. El nombre interno (`@myriota/*`, base, repositorio) no cambió.

## Empieza aquí (empalme del 30 de noviembre de 2026)

El proyecto cambió de responsable. **Funciona completo en desarrollo y no está desplegado.**

1. `docs/empalme.md`: qué hay, **qué falta y en qué orden**, accesos, personas y trampas conocidas.
2. `README.md`: instalación, comandos, variables, módulos, API y base de datos.
3. `docs/bitacora.md`: registro por fecha. Anota cada jornada con cambios.
4. `firmware/LEEME.md`: firmware de fábrica (qué descargar y dónde), compilación y configuración para energía.
5. Informe `docs/DES-INF-2026-000_Auditoria-y-contexto_v1.0.pdf` (24/11): hallazgos y requisitos.
6. `docs/00-contexto-inicial.md`: análisis de Aquora y datos de Myriota del comienzo (histórico, en parte desactualizado).

**Siguiente tarea:** desplegar en el servidor (`docs/empalme.md` 3.1). En paralelo, conseguir el mapa Modbus del Datasol Light (3.3).

## Reglas de trabajo

- Responde en español. Código de dominio, comentarios, commits (`feat:`, `fix:`, `docs:`) y documentación en español.
- **No inventes datos** (precios, fechas, protocolos, registros Modbus). Lo desconocido se marca `[COMPLETAR]` o se pregunta.
- Antes de modificar archivos, muestra un plan corto con las rutas. No borres nada existente sin confirmar.
- No edites `.env` ni `package-lock.json` a mano. Nunca imprimas ni subas secretos, ni la IP del servidor.
- Commit y push solo cuando el usuario lo pida.
- En el servidor: **no desactivar el ingreso SSH por contraseña** y no cambiar credenciales sin autorización de Vladimir o Pedro.
- Antes de escribir código Expo, lee la documentación de la versión del proyecto (SDK 58) en https://docs.expo.dev.
- Antes de dar algo por hecho: `npm run typecheck` y `npm test`.

## Reglas del producto

1. El tablero no miente: un dato congelado se ve congelado; un valor sin calidad no se muestra como número.
2. La hora es la del dispositivo; se guarda también la de llegada.
3. Nada se pierde en silencio: lo anómalo va a `dead_letter` con motivo.
4. La web solo recibe datos de dominio, nunca la carga cruda.

Hay valores **de ejemplo** marcados `DEMO` (`PanelScreen.tsx`, `SateliteScreen.tsx`) hasta tener datos reales.

## Stack

Monorepo npm. `apps/api` (NestJS 12 + zod, PostgreSQL/TimescaleDB), `apps/ingest` (Node `http`, guarda el POST crudo), `apps/worker` (decodifica), `apps/app` (Expo SDK 58, web y Android), `packages/contracts` (decodificador), `db/` (migración y permisos de producción), `firmware/rs485-puente/` (laboratorio).

- Sesión: Argon2id con pepper, JWT HS256 de 8 h; cookie httpOnly + SameSite=Strict en web, SecureStore en nativo; CSRF con `X-Requested-With`.
- Roles: `admin` (todo), `cnm` (ve y descarga todo), `usuario` (solo sus dispositivos). `@Roles` + `puedeVer`. Recurso ajeno = 404.
- Interfaz: colores solo de `constants/theme.ts`, objetivos táctiles de 48 px.
- Comandos: `npm run dev`, `npm run simular -- --historia 48`, `npm test`, `npm run typecheck`, `npm run apk`.
- Toda tabla nueva necesita su permiso en `db/permisos.sql`. SQL siempre con parámetros.

## Myriota (hechos confirmados)

- Red **UltraLite**; FlexSense `00fabf525b`. Cerca de 1,5 kB por día, mensaje óptimo de 20 B, cola de 24, vida de 31 h, demora real de 1 a 5 h. Sin tiempo real.
- Destination HTTP: cuerpo con `Data` (JSON dentro de una cadena) y `Packets[]` con `Timestamp`, `TerminalId`, `Value`; secreto en `X-Api-Key`. Detalle en `docs/referencia/myriota-api.md`.
- El «Message Store» de Myriota borra a las 4 semanas: el histórico vive en nuestra base.
- Sin confirmar: verificación de `SignData` y política de reintentos.

## Seguridad (requisitos)

S-01 a S-09 son obligatorios antes de publicar. Estado al 30/11/2026.

| ID | Prio | Requisito | Estado |
|---|---|---|---|
| S-01 | Alta | Identidad y claves por módulo; Device Manager con clave robusta y 2FA | Parcial |
| S-02 | Alta | Firmware con actualización firmada o procedimiento; canal de reporte | Parcial |
| S-03 | Alta | Destination solo por HTTPS con certificado válido | Falta dominio |
| S-04 | Alta | Verificar origen, límite de peticiones, rechazar dispositivos no registrados | Parcial |
| S-05 | Alta | Validar longitud, rango y hora; idempotencia; dead letter | Hecho |
| S-06 | Alta | Límite de intentos de login y Argon2id | Hecho |
| S-07 | Alta | Permisos por rol y alcance en cada endpoint | Hecho |
| S-08 | Alta | WebSocket con JWT y orígenes permitidos | No aplica |
| S-09 | Alta | Cookie segura, CSP, sin innerHTML ni source maps, CSRF | Hecho |
| S-10 | Media | Secretos fuera del código, mínimo privilegio en la base, respaldos cifrados | Faltan respaldos |
| S-11 | Media | Auditoría de accesos y alertas de equipos sin reporte | Parcial |
| S-12 | Media | Auditoría de dependencias en CI | Pendiente |
| S-13 | Media | Privacidad y retención (Ley 1581 de 2012) | Pendiente |
| S-14 | Media | Tamaño máximo, cola, límite por dispositivo | Parcial |
