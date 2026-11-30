# Empalme del proyecto Solora (Myriota)

- **Fecha:** 30 de noviembre de 2026.
- **Entrega:** Diego Pesillo, desarrollador de software.
- **Recibe:** quien asuma el proyecto.
- **Versión en PDF:** [DES-INF-2026-000_Empalme-Solora_v1.0.pdf](DES-INF-2026-000_Empalme-Solora_v1.0.pdf).
- **Estado:** funciona completo en un equipo de desarrollo. **No está desplegado.**

Este documento dice qué hay, qué falta y qué se debe entregar fuera del repositorio. La instalación está en el [README](../README.md); la auditoría detallada, en [el informe del 24/11](DES-INF-2026-000_Auditoria-y-contexto_v1.0.pdf); el registro por fecha, en la [bitácora](bitacora.md). **Nunca escribas aquí contraseñas, claves, tokens ni la IP del servidor.**

---

## 1. Primer día de quien recibe

1. Clonar (repositorio privado `Equipo-D3sarrollo/Myriota-Telcobras`) y seguir el README, secciones 3 y 4.
2. `npm run dev` y, en otra terminal, `npm run simular -- --historia 48`.
3. `npm test` (40 pruebas) y `npm run typecheck`.
4. Leer este documento, `CLAUDE.md` y el informe de auditoría.
5. Si usa Claude Code: abrirlo en la raíz del repositorio. Carga `CLAUDE.md` solo. Se le puede pedir: *«Lee CLAUDE.md y docs/empalme.md y dime cuál es la siguiente tarea»*.

Verificado el 30/11/2026: un clon limpio del commit `cb98d55` instala, pasa `typecheck` y las 40 pruebas.

## 2. Qué está hecho

| Parte | Estado |
|---|---|
| Ingesta del Destination HTTP, worker y decodificador del firmware de fábrica «tracker» | Hecho; probado con mensajes reales del FlexSense `00fabf525b` (10 al 12/11) |
| API: login, roles `admin`/`cnm`/`usuario`, usuarios, lecturas, informe CSV, pasadas, soporte | Hecho |
| Web y app Android (Solora) | Hecho; la APK se probó en un celular el 25/11 contra la API del PC |
| Docker de producción con HTTPS, usuarios de base de mínimo privilegio | Hecho; probado en un PC. **Nunca se ha instalado en el servidor** |
| Publicación por IP sin dominio (`TLS_INTERNO`) | Ajustado el 30/11; probado en un PC |
| Prueba RS-485 → FlexSense → satélite → Myriota Cloud | Exitosa: trama `0102a0ff` recibida el 24/11 a las 19:52 UTC |
| Lectura del medidor de energía y decodificador de energía | **No empezado**: faltan equipos y mapa Modbus |

> El panel muestra **valores de ejemplo** de energía y batería (`DEMO` en `apps/app/screens/PanelScreen.tsx`), y la pantalla Satélite, telemetría de ejemplo. Están marcados en pantalla. No se deben presentar como datos reales.

## 3. Pendientes, en orden

### 3.1 Desplegar en el servidor

Lo que indicó Pedro (audio del 27/11/2026): máquina virtual con Ubuntu Server (dijo «26.04, creo»), 3 GB de RAM y 60 GB de disco ampliable. Publicación temporal **por IP**, sin dominio todavía. SSH solo desde redes autorizadas (oficina y las que se agreguen). Crear llave pública SSH, **sin desactivar el ingreso por contraseña**. No cambiar credenciales sin autorización de Vladimir o de Pedro. Las credenciales se recibieron el 27/11.

1. Pedir a Pedro que autorice la IP pública desde donde se va a entrar.
2. Entrar por SSH, confirmar la versión (`cat /etc/os-release`) y agregar la llave pública (`ssh-keygen -t ed25519`, `ssh-copy-id`).
3. Instalar Docker con Compose: `curl -fsSL https://get.docker.com | sudo sh`. Si el script no soporta esa versión de Ubuntu, usar los paquetes de la distribución (no probado). No hace falta instalar MySQL ni MariaDB: PostgreSQL va en Docker.
4. Dar al servidor acceso de **solo lectura** al repositorio (deploy key de GitHub) y clonar.
5. `cp .env.example .env` y llenar con **secretos nuevos** (README 4.2), más:
   ```
   DOMINIO=<ip del servidor>
   TLS_INTERNO="tls internal"
   CORS_ORIGINS=https://<ip del servidor>
   DB_PASSWORD_API=...    DB_PASSWORD_INGEST=...    DB_PASSWORD_WORKER=...   (una línea cada una)
   ```
6. `docker compose -f docker-compose.prod.yml up -d --build`. La compilación de la web consume memoria; si el proceso muere, agregar memoria de intercambio (swap).
7. `docker compose -f docker-compose.prod.yml ps`: `migrar` terminado con código 0 y el resto arriba. Abrir `https://<ip>`: el navegador avisa por el certificado propio. Probar login con `SEED_USER_*`.
8. Anotarlo en la bitácora.

Limitaciones mientras no haya dominio: la APK no acepta el certificado propio, y el Destination de Myriota **no** debe apuntar ahí (S-03).

### 3.2 Dominio y datos reales

1. Registro DNS tipo A hacia la IP pública y puertos 80 y 443 abiertos.
2. En `.env`: `DOMINIO=<dominio>`, `TLS_INTERNO=` (vacío), `CORS_ORIGINS=https://<dominio>`; repetir el `up`.
3. En el `.env` poner `MYRIOTA_API_TOKEN` (nuevo), `MYRIOTA_DESTINATION_ID` y `MYRIOTA_MODULE_ID`; ejecutar `node scripts/myriota-destination.mjs cabecera` (necesita Node en la máquina donde se corra) y cambiar la URL del Destination a `https://<dominio>/ingest` (`PUT /destinations/{id}`, ver `docs/referencia/myriota-api.md`). **El Destination actual apunta a un túnel que ya no existe** y su cabecera tiene el secreto de desarrollo.
4. Mantener también el destino «Myriota Message Store» como respaldo (borra a las 4 semanas).

### 3.3 Equipos de energía

| Equipo | Datos de la ficha técnica |
|---|---|
| Inversor híbrido inti **CEIBA**, 48 V: `IIH-484502000` (2000 W), `IIH-484503000` (3000 W), `IIH-484504000` (3600-4000 W) | Comunicación CAN, USB, RS485 (WiFi/4G) y contacto seco. La ficha no dice el protocolo |
| Medidor **Excelec PPKW 1F2H 2W R**, monofásico, 120 V, 5(80) A, clase 1, prepago o pospago | No tiene RS485 propio; se lee por puerto óptico |
| **Excelec Datasol Light** (telemetría sobre ese medidor) | **RS485 Modbus**, 12 a 24 VDC. Entrega por hora promedio de V, A, W y kWh acumulado; por día, kWh y minutos disponibles; alertas |

Camino propuesto: `medidor ⟶ (óptico) Datasol Light ⟶ RS485 Modbus ⟶ FlexSense ⟶ satélite`.

1. Cerrar la cotización (en curso el 27/11; el archivo de Excel no está en el repositorio).
2. Pedir a Excelec el **mapa de registros Modbus** y los parámetros del puerto (velocidad, paridad, dirección). A inti, lo mismo para el inversor. El FlexSense tiene **un solo** puerto serie: compartir el bus entre los dos exige que ambos hablen Modbus con la misma configuración.
3. Probar el Modbus desde un PC con el conversor USR-TCP232-304 antes de tocar el firmware.
4. Firmware: maestro Modbus en el FlexSense, partiendo de `examples/modbus` del Flex SDK (guía en `firmware/LEEME.md`; Modbus aún no se ha probado) que empaquete en **20 bytes**. Presupuesto: cerca de 1,5 kB por día; hoy 4 mensajes diarios, y Myriota informó que pasar a 8 tiene costo.
5. Decodificador nuevo en `packages/contracts` (con pruebas). Debe distinguirse del tracker, que no trae versión: usar un byte de tipo o una tabla de dispositivos. Ver `docs/04-formato-del-mensaje.md`.
6. `apps/worker/src/procesar.ts`, tabla nueva (`apps/worker/db/002_...sql`), permisos en `db/permisos.sql` y que `db/migrar.sh` la aplique (toma todos los `*.sql` de cada carpeta; el worker en desarrollo solo lee `001_lecturas.sql`: agregar la lectura del nuevo).
7. API, web (quitar `DEMO`), simulador y rangos de calidad.

### 3.4 Antes de publicar (seguridad)

| Tarea | Requisito |
|---|---|
| Aceptar solo dispositivos registrados (lo demás a `dead_letter`) y limitar peticiones en `/ingest` | S-04, S-14 |
| Tabla de auditoría y pantalla de `dead_letter` para admin | S-11 |
| Respaldos automáticos cifrados y una restauración de prueba | S-10 |
| `npm audit --audit-level=high` en el CI (quedan 3 avisos moderados de herramientas Expo) | S-12 |
| 2FA en Device Manager si existe | S-01 |
| Concepto de Legal (Ley 1581 de 2012) y retención de datos | S-13 |
| Revisión de seguridad por alguien distinto al autor | S-01 a S-09 |

### 3.5 Fase 2

APK de producción con clave de firma propia y compilada contra `https://<dominio>` (`npm run apk -- --api https://<dominio>`; el script firma con la clave de depuración); selector de dispositivo y modelo organización → sitio; migraciones versionadas; actualizar los ADR; aviso por correo de tickets; rendimiento en móvil; informe de auditoría v1.1 (todavía dice «Myriota» y no recoge nada posterior al 24/11).

## 4. Preguntas sin respuesta

- ¿Qué variables y con qué frecuencia exige el **Centro Nacional de Monitoreo**? Investigación del 18/11 sin confirmar: probablemente el CNM del IPSE (Zonas No Interconectadas; Ley 2099 de 2021 art. 32, Decreto 1623 de 2015). No hay especificación pública de API. Un borrador (CREG 701 007 de 2022, vigencia no confirmada) pide kWh cada 15 min, potencia máxima diaria, eventos sin tensión, 30 días en el equipo y 2 años de retención. Gerencia dijo que «hay que enviar los datos»: no está claro si basta el rol `cnm`. Mientras tanto: guardar sin agregar y retener al menos 2 años.
- Precios de Myriota: se pidieron a sales@myriota.com el 19/11; confirmar si respondieron con cifras.
- Firma de mensajes (`SignData`) y política de reintentos del Destination: sin especificación.
- UltraLite en Colombia figura como «Early Access» (pruebas y despliegues pequeños), según investigación del 19/11.

## 5. Entregas fuera del repositorio

Según Diego (30/11/2026), las entregas de equipos, archivos y accesos ya se hicieron. Los valores **no** se escriben aquí. La última columna es lo que le toca a quien recibe.

| Qué | Nota | Quien recibe debe |
|---|---|---|
| GitHub (organización y repositorio) | Repositorio privado | Confirmar acceso y retirar el que ya no corresponda |
| Device Manager de Myriota | Descarga de firmware, mensajes y Destinations | Entrar con usuario propio y cambiar contraseñas compartidas |
| Token de la API de Myriota | El anterior es del entorno de desarrollo | **Revocarlo** y crear uno nuevo |
| Servidor: credenciales SSH | Recibidas el 27/11 | Cambiarlas solo con autorización de Vladimir o Pedro |
| Cuenta de Claude de la empresa | Correo de cesión enviado el 27/11 | — |
| FlexSense `00fabf525b` | Tiene el firmware de prueba, que gasta batería | Reprogramarlo para energía o volver a fábrica (`firmware/LEEME.md`) |
| Firmware de fábrica | No está en el repositorio | Descargarlo de Device Manager (`firmware/LEEME.md`, 1) |
| Conversor USR-TCP232-304 y adaptador de bornes | IP 192.168.0.7, TCP Server, puerto 23, 115200 8N1; PC con IP fija 192.168.0.50 | — |
| Fichas técnicas y archivo de cotización | No están en el repositorio | — |
| Diseño en Figma «Myriota_Designs», logos originales y video original (`media/`) | En el repositorio están los PNG y el video optimizado | — |

**No hace falta copiar** lo que solo vivía en el PC de desarrollo: `.env` (el servidor usa secretos nuevos), base de desarrollo, `C:\sol`, carpeta `Flex-SDK` (se clona de nuevo) y los HTML de los informes (los PDF sí están en `docs/`). Revisado el 30/11: ningún secreto del `.env` aparece en el historial de git.

## 6. Personas

| Persona | Para qué |
|---|---|
| Pedro | Servidor, redes y soporte. Correo (tomado de una transcripción, confirmar): cgproyectos@telcobras.com |
| Vladimir | Autoriza cambios de credenciales del servidor |
| Guido | Apoyó las conexiones físicas RS-485 |
| centrodegestion@telcobras.com | Correo de soporte que muestra la aplicación |

## 7. Trampas conocidas

| Situación | Qué hacer |
|---|---|
| `npm install -w <paquete> <lib>` falla con `Cannot read properties of null (reading 'location')` | Editar la versión en el `package.json` y correr `npm install` en la raíz |
| Mapa con globo vacío | Falta el worker de MapLibre: `npm install` (lo copia el `postinstall`) |
| Typecheck falla en el CI por `.css` | No borrar `apps/app/tipos-expo.d.ts` |
| Un servicio falla en Docker con error de decoradores | Cada servicio arranca desde su carpeta (`working_dir`) |
| APK: `ninja: error: mkdir(...)` | Rutas largas de Windows y CMake 3.31.6 (README 5.2); usar `npm run apk` |
| Flex SDK: «Failed to merge the network info» | Finales de línea CRLF: en el SDK, `git config core.autocrlf false` y restaurar los archivos |
| `updater.py` se queda en «Please connect/reconnect» | Indicar el puerto, por ejemplo `-p COM4`; encender el FlexSense con su botón |
| La trama RS-485 se pierde | Esperar 0,3 s después de `READY` (ya está en `enviar_trama.py`) |
| HTTPS por IP responde `tlsv1 alert internal error` | Falta `TLS_INTERNO="tls internal"` en `.env` |
