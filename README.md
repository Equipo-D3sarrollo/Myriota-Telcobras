# Solora

**Solora** es la plataforma web y Android de TELCOBRAS S.A.S. que monitorea la energía solar de escuelas y kioscos rurales. Sus equipos envían los datos por la red satelital de [Myriota](https://myriota.com), el proveedor del satélite y del dispositivo FlexSense. El repositorio, los paquetes (`@myriota/*`) y la base conservan el nombre interno «myriota». El dispositivo mide, el satélite lleva el mensaje a Myriota Cloud, Myriota lo reenvía a nuestro servidor por HTTP, y el servidor lo decodifica, lo guarda como serie de tiempo y lo muestra en un tablero.

Este documento explica cómo instalar, correr, probar y desplegar el proyecto en cualquier máquina. El contexto del proyecto, la auditoría y los pendientes están en el informe `docs/DES-INF-2026-000_Auditoria-y-contexto_v1.0.pdf`.

- **Estado (30 de noviembre de 2026):** funciona completo en desarrollo y **no está desplegado**. Probado con mensajes reales de un FlexSense (`00fabf525b`) por la red UltraLite. Hay servidor asignado, sin dominio.
- **¿Recibes el proyecto?** Empieza por [`docs/empalme.md`](docs/empalme.md): pendientes en orden, accesos y trampas conocidas.
- **Dispositivo de prueba:** Myriota FlexSense con firmware de fábrica «tracker», 4 mensajes al día, demora real de 1 a 5 horas.
- **Responsable:** Desarrollo de Software, Telcobras.

---

## Contenido

1. [Cómo funciona](#1-cómo-funciona)
2. [Estructura del repositorio](#2-estructura-del-repositorio)
3. [Requisitos](#3-requisitos)
4. [Instalación paso a paso](#4-instalación-paso-a-paso)
5. [Correr el proyecto](#5-correr-el-proyecto)
6. [Datos de prueba (simulador)](#6-datos-de-prueba-simulador)
7. [Comandos](#7-comandos)
8. [Variables de entorno](#8-variables-de-entorno)
9. [Módulos](#9-módulos)
10. [API REST](#10-api-rest)
11. [Base de datos](#11-base-de-datos)
12. [Roles y permisos](#12-roles-y-permisos)
13. [Seguridad](#13-seguridad)
14. [Pruebas y CI](#14-pruebas-y-ci)
15. [Producción con Docker](#15-producción-con-docker)
16. [Myriota: Destination y Device Manager](#16-myriota-destination-y-device-manager)
17. [Firmware](#17-firmware)
18. [Problemas comunes](#18-problemas-comunes)
19. [Convenciones](#19-convenciones)
20. [Documentación](#20-documentación)

---

## 1. Cómo funciona

```
FlexSense ──satélite──> Myriota Cloud ──POST HTTPS──> proxy (Caddy) ──> ingest ──> bandeja_entrada
                                                                                        │
                                                         web / Android <── api <── lecturas <── worker
                                                                                  dead_letter <──┘
```

1. **Dispositivo.** El FlexSense arma un mensaje binario de 20 bytes (hora, posición, temperatura, batería) y lo encola. La red UltraLite lo entrega en horas, no en segundos.
2. **Myriota Cloud** llama a nuestro *Destination HTTP* con un `POST` por mensaje. Agrega la cabecera `X-Api-Key` con un secreto compartido.
3. **`apps/ingest`** verifica el secreto, limita el tamaño y guarda el cuerpo crudo en `bandeja_entrada`. No interpreta nada. Si el mismo cuerpo llega dos veces, se guarda una vez.
4. **`apps/worker`** revisa la bandeja cada 5 s, decodifica cada mensaje con `packages/contracts` y lo guarda en `lecturas`. Si el mensaje es inválido, va a `dead_letter` con el motivo.
5. **`apps/api`** entrega a la web los datos de dominio, con login, roles y alcance por dispositivo. Nunca entrega la carga cruda.
6. **`apps/app`** es la web y la app Android, desde el mismo código Expo.

Reglas que guían todo el código:

1. **El tablero no miente.** Un dato congelado se ve congelado; un valor sin calidad no se muestra como número.
2. **La hora es la del dispositivo**, no la de llegada. Se guardan las dos.
3. **Nada se pierde en silencio.** Lo anómalo va al dead letter con su motivo.
4. **La web solo recibe datos de dominio**, nunca la carga cruda.

---

## 2. Estructura del repositorio

Monorepo npm con *workspaces*.

```
.
├── apps/
│   ├── api/          API REST (NestJS 12): login, roles, usuarios, lecturas, informes CSV, pasadas, tickets
│   ├── app/          Web y Android (Expo SDK 58, expo-router, React Native Web, MapLibre)
│   ├── ingest/       Punto de entrada del Destination HTTP de Myriota (Node http, sin framework)
│   └── worker/       Decodifica la bandeja a lecturas o dead letter
├── packages/
│   └── contracts/    Decodificador del mensaje "tracker" compartido (TypeScript puro, con pruebas)
├── db/               Migración de producción (migrar.sh) y permisos por servicio (permisos.sql)
├── scripts/
│   ├── dev.mjs                   Levanta todo el entorno de desarrollo en una terminal
│   ├── simulador.mjs             Mensajes falsos con formato real de Myriota (solo localhost)
│   └── myriota-destination.mjs   Configura el Destination HTTP con la API de Myriota
├── firmware/rs485-puente/        App de laboratorio para el FlexSense (Flex SDK, C)
├── docs/             Arquitectura, ADR, referencia de Myriota, despliegue e informes
├── Dockerfile                    Imágenes de producción: server (api/ingest/worker) y proxy (Caddy + web)
├── docker-compose.yml            Desarrollo: solo la base de datos
├── docker-compose.prod.yml       Producción: proxy, api, ingest, worker, migrar y db
├── Caddyfile                     HTTPS automático, cabeceras de seguridad, rutas /api e /ingest
└── .env.example                  Plantilla de configuración (copiar a .env)
```

---

## 3. Requisitos

| Herramienta | Versión | Para qué |
|---|---|---|
| [Node.js](https://nodejs.org) | 22 o superior (recomendado 24, el de las imágenes Docker) | Todo el código |
| npm | El que trae Node (11 o superior) | Dependencias y comandos |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows o macOS) o Docker Engine con Compose (Linux) | Docker 24 o superior | Base de datos en desarrollo; todo en producción |
| Git | Cualquiera reciente | Clonar el repositorio |
| Navegador | Chrome, Edge o Firefox recientes | La web |

Opcional:

- **Android:** la app [Expo Go](https://expo.dev/go) en un teléfono en la misma red Wi-Fi, o Android Studio con un emulador.
- **Firmware:** Python 3.10 o superior y el Flex SDK de Myriota (ver [17. Firmware](#17-firmware)).

En Windows, los comandos de este documento son para **Git Bash**. En PowerShell funcionan igual, salvo `cp` (usar `Copy-Item`).

---

## 4. Instalación paso a paso

### 4.1 Clonar e instalar dependencias

```bash
git clone https://github.com/Equipo-D3sarrollo/Myriota-Telcobras.git
cd Myriota-Telcobras
npm install
```

`npm install` instala todos los workspaces y, al terminar, copia el *worker* de MapLibre a `apps/app/public/maplibre/`. Sin esa copia el mapa 3D sale vacío. Si alguna vez falta, basta con volver a correr `npm install`.

### 4.2 Crear el archivo `.env`

```bash
cp .env.example .env
```

Abre `.env` y llena estos valores. Para generar cada secreto usa los comandos de la tabla. Cada valor generado debe ser distinto.

| Variable | Qué poner | Cómo generarlo |
|---|---|---|
| `JWT_SECRET` | Secreto de al menos 32 caracteres | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `PASSWORD_PEPPER_V1_BASE64` | 64 bytes en base64 | `node -e "console.log(require('crypto').randomBytes(64).toString('base64'))"` |
| `SEED_USER_EMAIL` y `SEED_USER_PASSWORD` | Tu correo y una contraseña de al menos 12 caracteres: serán el administrador inicial | — |
| `DB_PASSWORD` | Contraseña de tu base local | `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"` |
| `INGEST_SECRET` | Secreto que Myriota enviará en `X-Api-Key` | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |

Lo demás puede quedar como viene. `MYRIOTA_API_TOKEN` solo hace falta para ver las pasadas reales de satélite y para configurar el Destination. Sin él, la pantalla Satélite avisa que no hay datos.

> **Nunca subas `.env` al repositorio** (ya está en `.gitignore`). Cada desarrollador usa el suyo, con sus propios secretos. El `.env` de producción vive solo en el servidor.

### 4.3 Abrir Docker Desktop

La base de datos corre en un contenedor. Docker Desktop debe estar abierto antes de arrancar.

### 4.4 Arrancar

```bash
npm run dev
```

La primera vez descarga la imagen de PostgreSQL con TimescaleDB, unos 300 MB. Cuando en la consola aparezcan `[api]`, `[ingest]`, `[worker]` y `[web]`, abre **http://localhost:8081** e inicia sesión con `SEED_USER_EMAIL` y `SEED_USER_PASSWORD`.

### 4.5 Cargar datos de prueba

En otra terminal, con `npm run dev` corriendo:

```bash
npm run simular -- --historia 48
```

En unos segundos el panel, el mapa y los informes muestran tres dispositivos falsos. Ver [6. Datos de prueba](#6-datos-de-prueba-simulador).

---

## 5. Correr el proyecto

### 5.1 Desarrollo (lo normal para programar)

| Acción | Comando |
|---|---|
| Levantar todo (base, api, ingest, worker y web) | `npm run dev` |
| Apagar los servicios | `Ctrl + C` en esa terminal |
| Apagar también la base | `docker compose stop` |
| Ver la web | http://localhost:8081 |

Los cambios de código se recargan solos: la API, la ingesta y el worker con `tsx watch`, y la web con Metro.

Puertos en desarrollo:

| Servicio | Puerto | Nota |
|---|---|---|
| Web (Metro / Expo) | 8081 | |
| API | 4000 | Prefijo `/api` |
| Ingesta | 4100 | `POST /ingest`, `GET /health` |
| PostgreSQL | 5432 | Solo en `127.0.0.1`, nunca expuesto a la red |

También se puede levantar cada pieza por separado, cada una en su terminal: `docker compose up -d`, `npm run dev:api`, `npm run dev:ingest`, `npm run dev:worker` y `npm run web`.

### 5.2 Android

1. `npm run dev:app` (o `npm run dev`, que también abre Metro).
2. En `apps/app/app.json` cambia `extra.apiBaseUrl` de `http://localhost:4000` a la IP de tu PC en la red local, por ejemplo `http://192.168.0.50:4000`. El teléfono no conoce el `localhost` del PC. **No subas ese cambio.**
3. Escanea el código QR con Expo Go.

**APK instalable** (Windows): `npm run apk`. Compila en una copia con ruta corta (`C:\sol`), toma el último commit de esta carpeta y apunta la app a la API de tu PC en la red local (o a la que indiques con `-- --api https://<dominio>`). Requisitos de una sola vez: Android SDK en `C:\Android`, JDK 17 o superior, `sdkmanager "cmake;3.31.6"` y rutas largas de Windows activadas (PowerShell como administrador: `New-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" -Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force`). La APK queda en `C:\sol\apps\app\android\app\build\outputs\apk\release\app-release.apk` y una copia en `descargas/solora.apk` de esta carpeta.

| Caso | Orden |
|---|---|
| Producción (con dominio) | `npm run apk -- --api https://<dominio>` |
| Prueba contra el servidor por IP (sin dominio, `TLS_INTERNO="tls internal"`) | `npm run apk -- --api https://<IP>:<puerto> --ca caddy-root.crt` |
| Prueba en la red local | `npm run apk` |

- **`--ca`**: Android no acepta el certificado propio de Caddy. La APK de prueba confía además en la raíz de ese servidor, que se saca en el servidor con `docker compose -f docker-compose.prod.yml exec proxy cat /data/caddy/pki/authorities/local/root.crt > caddy-root.crt`. Es pública (no es secreta), pero no se sube al repositorio. Con dominio real se compila sin `--ca`.
- **Firma**: sin más, queda firmada con la clave de depuración del PC. Para repartirla, firmar siempre con la misma clave propia (si cambia, el teléfono no actualiza sin desinstalar): `keytool -genkeypair -v -keystore solora.jks -alias solora -keyalg RSA -keysize 4096 -validity 10000` una sola vez, guardar el `.jks` y su contraseña fuera del repositorio, y antes de compilar definir `SOLORA_KEYSTORE`, `SOLORA_KEY_ALIAS` y `SOLORA_KEYSTORE_PASS` (y `SOLORA_KEY_PASS` si la clave tiene otra contraseña).
- **Versión**: subir `expo.version` y `expo.android.versionCode` en `apps/app/app.json` antes de cada APK que se reparta.
- **Publicarla en el login**: copiar `descargas/solora.apk` a la carpeta `descargas/` del repositorio en el servidor (por ejemplo `scp -P <puerto> descargas/solora.apk <usuario>@<servidor>:~/solora/descargas/`). Caddy la sirve en `/descargas/solora.apk` y el login de la web muestra «Descargar app para Android» solo si el archivo existe; no hace falta reconstruir.
- **Instalarla**: abrir el enlace en el teléfono, descargar, permitir «Instalar apps desconocidas» para el navegador cuando Android lo pida y tocar Instalar. Play Protect puede avisar porque no viene de Play Store: «Instalar de todas formas».


En el teléfono la sesión viaja como token en `SecureStore`, no en cookie. El mapa 3D solo existe en la web; en Android se muestra una lista.

### 5.3 Producción en tu PC (para probar el despliegue)

```bash
docker compose -f docker-compose.prod.yml up -d --build    # levantar
docker compose -f docker-compose.prod.yml down              # apagar (conserva los datos)
```

Abre **https://localhost**. El navegador avisará que el certificado es local: acepta y continúa. Necesita además `DB_PASSWORD_API`, `DB_PASSWORD_INGEST` y `DB_PASSWORD_WORKER` en `.env` (ver [15. Producción](#15-producción-con-docker)).

> Desarrollo y producción usan **bases separadas** (volúmenes distintos): los usuarios y lecturas de una no aparecen en la otra. Nunca uses `down -v`: borra la base.

---

## 6. Datos de prueba (simulador)

`scripts/simulador.mjs` envía a la ingesta **local** mensajes falsos con el mismo formato que Myriota. Así se prueba todo el camino (ingesta → worker → lecturas → API → web) sin satélite y sin tocar datos reales.

```bash
npm run simular                      # un mensaje por dispositivo cada 10 s
npm run simular -- --historia 48     # antes, llena 48 h hacia atrás (una lectura cada 15 min)
npm run simular -- --cada 60         # un mensaje cada 60 s
```

- **Tres dispositivos falsos:** `aaaaaa0001` (Cali), `aaaaaa0002` (Bogotá) y `aaaaaa0003` (Leticia). Los IDs son hexadecimales porque la API solo acepta IDs de 10 caracteres hexadecimales.
- **Imita a la red real:** cerca del 10 % de los mensajes llega con 1 a 5 h de atraso, como en UltraLite; un 5 % llega repetido y debe guardarse una sola vez; un 3 % es inválido y debe ir al dead letter.
- **Se revisa a sí mismo:** antes de enviar, cada mensaje se comprueba con el decodificador real.
- **Solo envía a `localhost`.** Si se le da otra dirección, se niega.

Para borrar los datos simulados de tu base local (cambia `<usuario>` y `<base>` por `DB_USER` y `DB_NAME`):

```bash
docker compose exec db psql -U <usuario> -d <base> -c "DELETE FROM lecturas WHERE terminal_id LIKE 'aaaaaa%'"
```

---

## 7. Comandos

Todos desde la raíz del repositorio.

| Comando | Qué hace |
|---|---|
| `npm install` | Instala dependencias y copia el worker de MapLibre |
| `npm run dev` | Base + api + ingest + worker + web en una terminal |
| `npm run simular` | Simulador de mensajes (ver sección 6) |
| `npm run dev:api` / `dev:ingest` / `dev:worker` | Cada servicio por separado, con recarga |
| `npm run web` | Solo la web (Expo, puerto 8081) |
| `npm run dev:app` | Expo para Android (Expo Go) y web |
| `npm test` | Todas las pruebas (40, ejecutor nativo de Node) |
| `npm run typecheck` | Revisión de tipos de todos los workspaces |
| `docker compose up -d` / `stop` | Base de desarrollo |
| `docker compose -f docker-compose.prod.yml up -d --build` | Producción completa |
| `node scripts/myriota-destination.mjs <cabecera\|asociar\|probar\|ver\|pasadas>` | Configurar el Destination de Myriota (sección 16) |

---

## 8. Variables de entorno

Un solo `.env` en la raíz lo leen todos los servicios en desarrollo. En producción, cada contenedor recibe **solo sus variables** (ver `docker-compose.prod.yml`).

| Variable | Obligatoria | Usa | Descripción |
|---|---|---|---|
| `JWT_SECRET` | Sí | api | Firma de sesiones (HS256). En producción la API no arranca si tiene menos de 32 caracteres o es el de ejemplo |
| `JWT_EXPIRES_IN` | No (8h) | api | Duración de la sesión |
| `PASSWORD_PEPPER_CURRENT_VERSION` | Sí | api | Versión del pepper vigente (1) |
| `PASSWORD_PEPPER_V1_BASE64` | Sí | api | Pepper de Argon2id. **No se puede cambiar** sin invalidar las contraseñas: para rotarlo se agrega `V2` y se sube la versión |
| `CORS_ORIGINS` | Sí en desarrollo | api | Orígenes permitidos, separados por coma. Desarrollo: `http://localhost:8081`; producción: `https://<dominio>` |
| `PORT` | No (4000) | api | Puerto de la API |
| `SEED_USER_EMAIL`, `SEED_USER_PASSWORD`, `SEED_USER_NAME` | Sí la primera vez | api | Administrador inicial. Se crea solo si el correo no existe; cambiarlo después no cambia la clave guardada |
| `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Sí | todos | Usuario dueño de la base. En producción solo lo usa `migrar` |
| `DB_HOST` | No (127.0.0.1) | todos | En producción el compose lo fija en `db` |
| `DB_PASSWORD_API`, `DB_PASSWORD_INGEST`, `DB_PASSWORD_WORKER` | Sí en producción | migrar, api, ingest, worker | Claves de los usuarios de mínimo privilegio |
| `INGEST_SECRET` | Sí | ingest, simulador | Secreto que Myriota envía en `X-Api-Key` |
| `INGEST_PORT` | No (4100) | ingest | Puerto de la ingesta |
| `MYRIOTA_API_TOKEN` | Para pasadas y Destination | api, scripts | Token de larga duración de Device Manager (se muestra una sola vez) |
| `MYRIOTA_DESTINATION_ID`, `MYRIOTA_MODULE_ID` | Para el script de Destination | scripts | IDs del Destination y del módulo |
| `SITE_LATITUDE`, `SITE_LONGITUDE` | Para pasadas | api | Sitio cuyas ventanas de satélite se muestran |
| `DOMINIO` | En producción | proxy | Dominio público o IP del servidor; con `localhost` usa un certificado local |
| `TLS_INTERNO` | Solo sin dominio | proxy | `"tls internal"` para publicar por IP con certificado propio; con dominio, vacío |
| `LOGIN_RATE_LIMIT_MAX`, `RATE_LIMIT_MAX` y sus `_WINDOW_MS` | No | api | Límites de peticiones (por defecto 10/min en login y 300/min en el resto) |

---

## 9. Módulos

### 9.1 `packages/contracts`: decodificador

`src/tracker.ts` convierte el hexadecimal del mensaje «tracker» del FlexSense en una lectura. Formato little-endian: secuencia `u8`, hora `u32` (epoch UTC), latitud y longitud `i32 × 1e-7`, temperatura `i16 × 0,01 °C`, batería `i16` en mV (firmware 1.6.0 o superior); relleno `0xCC` hasta 20 bytes. Rechaza con un motivo: `HEX_INVALIDO`, `LONGITUD_INESPERADA`, `HORA_INVALIDA`, `HORA_FUTURA` y `FUERA_DE_RANGO`. Sin fix GPS (latitud 0) guarda la lectura sin ubicación. Detalle en `docs/04-formato-del-mensaje.md`.

### 9.2 `apps/ingest`: entrada pública

Servidor `node:http` sin framework, para que la superficie expuesta a internet sea mínima. `POST /ingest`:

1. Exige `X-Api-Key` y la compara en tiempo constante (`timingSafeEqual` sobre hashes).
2. Corta cuerpos de más de 4 KB (el proxy además corta en 8 KB).
3. Guarda el cuerpo y las cabeceras en `bandeja_entrada`, con la huella SHA-256 del cuerpo como clave única. Un reenvío idéntico no duplica.
4. Responde 2xx. Si la base falla, responde error para que Myriota pueda reintentar.

`GET /health` sirve al healthcheck de Docker.

### 9.3 `apps/worker`: procesador

Cada 5 s toma hasta 50 pendientes con `FOR UPDATE SKIP LOCKED`, en una transacción. `src/procesar.ts` valida el cuerpo con zod: `Data` es un JSON dentro del JSON, con un arreglo `Packets`. Después decodifica cada paquete y lo guarda en `lecturas` (`ON CONFLICT DO NOTHING`: idempotente) o en `dead_letter`, y marca la fila como procesada. Si algo falla, la transacción se revierte y la fila se reintenta en el siguiente ciclo.

### 9.4 `apps/api`: API REST

NestJS 12 con módulos:

| Módulo | Carpeta | Hace |
|---|---|---|
| auth | `src/modules/auth` | Login (Argon2id + pepper), sesión JWT, guard global, roles, gestión de usuarios |
| lecturas | `src/modules/lecturas` | Dispositivos, lecturas e informe CSV por rango de fechas |
| pasadas | `src/modules/pasadas` | Ventanas de satélite (Access Times de Myriota) para el sitio del `.env` |
| tickets | `src/modules/tickets` | Consultas de soporte entre usuarios y administradores |
| infraestructura | `src/infrastructure` | Pool de PostgreSQL, endurecimiento HTTP, validación zod |

Todas las rutas son privadas salvo las marcadas `@Public()`. El guard lee el usuario de la base en cada petición: si se desactiva una cuenta o se le cambia el rol, el cambio aplica de inmediato.

### 9.5 `apps/app`: web y Android

Expo SDK 58 con expo-router. `app/(auth)` tiene el login y `app/(app)` las pantallas con sesión, separadas con `Stack.Protected`.

| Pantalla | Archivo | Contenido |
|---|---|---|
| Login | `app/(auth)/login.tsx` | Video de fondo (se carga 1,5 s después de la página) |
| Panel | `app/(app)/index.tsx` + `screens/PanelScreen.tsx` | Última lectura, frescura, próxima ventana de satélite, temperatura |
| Mapa | `app/(app)/mapa.tsx` + `components/MapaGlobo.web.tsx` | Globo 3D con MapLibre y tiles de OpenFreeMap |
| Satélite | `app/(app)/satelite.tsx` + `screens/SateliteScreen.tsx` | Próximas pasadas y ventanas |
| Informes | `app/(app)/informes.tsx` | Gráfica y descarga CSV por rango |
| Soporte | `app/(app)/soporte.tsx` | Tickets |
| Usuarios | `app/(app)/usuarios.tsx` | Gestión de cuentas (solo admin) |
| Perfil | `app/(app)/perfil.tsx` | Datos de la cuenta y tema claro/oscuro |

- **Servicios** (`services/`): cliente HTTP (`api.ts`, con `X-Requested-With` y cookie), sesión, y cálculo de frescura (`frescura.ts`).
- **Estados de frescura:** `live` hasta 14 h, `idle` hasta 37 h y `stale` después; `unknown` si la hora no es confiable. Están calibrados para UltraLite: 4 mensajes al día y 31 h de vida máxima de un mensaje.
- **Tema:** `constants/theme.ts`; las pantallas no usan colores hexadecimales sueltos.
- **Fuentes:** Inter en WOFF2 recortadas al alfabeto latino (`public/fonts`).

---

## 10. API REST

Base: `http://localhost:4000/api` en desarrollo y `https://<dominio>/api` en producción.

| Método | Ruta | Roles | Descripción |
|---|---|---|---|
| POST | `/auth/login` | público (10/min) | Inicia sesión. Web: cookie httpOnly. Nativa (`X-Client: native`): token en el cuerpo |
| POST | `/auth/logout` | público | Borra la cookie |
| GET | `/auth/me` | todos | Usuario de la sesión |
| GET | `/usuarios` | admin | Lista de cuentas |
| POST | `/usuarios` | admin | Crea una cuenta |
| PATCH | `/usuarios/:id` | admin | Edita nombre, rol, dispositivos, estado o contraseña |
| GET | `/dispositivos` | todos | Dispositivos visibles con su última lectura |
| GET | `/dispositivos/:id/lecturas?limite=100` | todos | Últimas lecturas (máximo 500) |
| GET | `/dispositivos/:id/informe?desde=AAAA-MM-DD&hasta=AAAA-MM-DD` | todos | CSV para Excel (separador `;`, coma decimal, hora de Colombia), máximo 366 días |
| GET | `/pasadas` | todos | Próximas ventanas de satélite |
| GET | `/pasadas/proxima` | todos | La siguiente ventana |
| GET | `/tickets` | todos | Tickets propios (admin: todos) |
| POST | `/tickets` | todos | Abre un ticket |
| GET | `/tickets/:id` | dueño o admin | Ticket con mensajes |
| POST | `/tickets/:id/mensajes` | dueño o admin | Responde |
| PATCH | `/tickets/:id` | admin | Cambia el estado |

- **CSRF:** las peticiones que cambian algo y usan cookie deben llevar la cabecera `X-Requested-With`.
- **Recursos ajenos:** un dispositivo o ticket ajeno responde **404**, igual que uno inexistente. Así no se revela que existe.

---

## 11. Base de datos

PostgreSQL 16 con TimescaleDB 2.17.2. Las tablas se crean con `CREATE TABLE IF NOT EXISTS`. En desarrollo las crea cada servicio al arrancar; en producción, el contenedor `migrar`.

| Tabla | Archivo | Escribe | Contenido |
|---|---|---|---|
| `usuarios` | `apps/api/db/001_usuarios.sql` | api | Cuentas, rol, hash Argon2id, dispositivos asignados |
| `tickets`, `ticket_mensajes` | `apps/api/db/002_tickets.sql` | api | Soporte |
| `bandeja_entrada` | `apps/ingest/db/001_bandeja.sql` | ingest, worker | POST crudo de Myriota, huella única, marca `procesado` |
| `lecturas` | `apps/worker/db/001_lecturas.sql` | worker | Hypertable por `hora_dispositivo`; clave (`terminal_id`, `hora_dispositivo`, `valor_hex`) |
| `dead_letter` | `apps/worker/db/001_lecturas.sql` | worker | Mensajes rechazados con motivo y detalle |

Para entrar a la base de desarrollo:

```bash
docker compose exec db psql -U <DB_USER> -d <DB_NAME>
```

> **Al cambiar una tabla que ya existe:** `CREATE TABLE IF NOT EXISTS` no altera tablas creadas. Escribe un archivo nuevo, por ejemplo `003_...sql`, con `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`. Agrégalo donde el servicio lo lee y, si la tabla nueva lo necesita, sus permisos en `db/permisos.sql`.

---

## 12. Roles y permisos

| Rol | Quién | Ve | Gestiona |
|---|---|---|---|
| `admin` | Telcobras | Todo | Usuarios, tickets |
| `cnm` | Centro Nacional de Monitoreo | Todos los dispositivos, descarga informes | Nada |
| `usuario` | Escuela o kiosco | Solo los dispositivos asignados en su cuenta | Nada |

El rol lo fija siempre el servidor; nunca viene del cliente. El alcance se aplica en cada endpoint con `puedeVer()` (`apps/api/src/modules/auth/roles.decorator.ts`).

---

## 13. Seguridad

Los requisitos S-01 a S-14 y su estado están en `CLAUDE.md`. Resumen de lo implementado:

- **Sesión:** JWT HS256 con algoritmo fijo, 8 h. En la web va en una cookie `httpOnly`, `SameSite=Strict` y `Secure` en producción; nunca en `localStorage`.
- **Contraseñas:** Argon2id con pepper versionado; límite de 10 intentos de login por minuto. El login no revela si un correo existe.
- **HTTP:** helmet; límite de 300 peticiones por minuto; CORS con lista cerrada; zod estricto que rechaza campos de más.
- **Proxy (Caddy):** HTTPS automático, HSTS, CSP sin `unsafe-inline` en scripts, `X-Frame-Options: DENY`, COOP y Permissions-Policy.
- **Ingesta:** secreto en tiempo constante, límite de tamaño, idempotencia.
- **SQL:** todas las consultas usan parámetros (`$1`, `$2`…). Los únicos nombres armados como texto salen de una lista fija de columnas.
- **Base en producción:** un usuario por servicio, sin permiso de DDL (`db/permisos.sql`). La ingesta solo puede insertar en la bandeja.
- **Secretos:** solo en `.env`, que no se sube. En producción, cada contenedor recibe solo sus variables.
- **Web:** sin `innerHTML`; los globos del mapa se arman con `textContent`.

Si encuentras una vulnerabilidad, avisa al líder de Desarrollo. No la publiques en un issue.

---

## 14. Pruebas y CI

```bash
npm test            # 40 pruebas: api 21, app 6, ingest 5, worker 3, contracts 5
npm run typecheck
```

- **Ejecutor:** el nativo de Node (`node --test`) con `tsx`. Las pruebas de la API usan un repositorio de usuarios en memoria, así que no necesitan base.
- **Pruebas del decodificador:** usan mensajes reales del FlexSense.
- **CI:** GitHub Actions (`.github/workflows/ci.yml`) corre `npm ci`, `typecheck` y `test` en cada push y pull request, con Node 22. Un push con el CI en rojo no se integra.

---

## 15. Producción con Docker

Guía completa: [`docs/despliegue.md`](docs/despliegue.md). En resumen:

| Contenedor | Imagen | Expuesto |
|---|---|---|
| `proxy` | Caddy 2.10.2 + web exportada | 80 y 443 |
| `api`, `ingest`, `worker` | `node:24.14.1-alpine` (una imagen, tres comandos) | No |
| `migrar` | TimescaleDB (usa `psql`); corre y termina | No |
| `db` | `timescale/timescaledb:2.17.2-pg16` | No |

1. Servidor con Docker, puertos 80 y 443 abiertos y un dominio apuntando a su IP.
2. `git clone` y `cp .env.example .env`. Llena **secretos nuevos**, distintos de los de desarrollo, además de `DOMINIO`, `CORS_ORIGINS=https://<dominio>` y las tres `DB_PASSWORD_*`.
3. `docker compose -f docker-compose.prod.yml up -d --build`.
4. Apuntar el Destination de Myriota a `https://<dominio>/ingest` (sección 16).

En cada `up`, `migrar` crea o actualiza las tablas y los usuarios de mínimo privilegio con el usuario dueño, y después arrancan los servicios.

| Respaldo | Comando |
|---|---|
| Copia | `docker compose -f docker-compose.prod.yml exec db pg_dump -U <DB_USER> <DB_NAME> > respaldo.sql` |

Guarda la copia cifrada y fuera del servidor. Los respaldos automáticos están pendientes.

---

## 16. Myriota: Destination y Device Manager

- **Device Manager** (portal web de Myriota; pide la cuenta a quien administra el proyecto): ahí se ven los dispositivos, el historial de mensajes (*User Messages History*), los Destinations y los tokens.
- **API de Myriota:** `https://api.myriota.com/v1`. Referencia en [`docs/referencia/myriota-api.md`](docs/referencia/myriota-api.md).

`scripts/myriota-destination.mjs` (lee `MYRIOTA_API_TOKEN`, `MYRIOTA_DESTINATION_ID`, `MYRIOTA_MODULE_ID` e `INGEST_SECRET`; nunca imprime secretos):

| Subcomando | Hace |
|---|---|
| `cabecera` | Pone `X-Api-Key: <INGEST_SECRET>` en el Destination |
| `asociar` | Asocia el módulo al Destination |
| `probar` | Inyecta un mensaje de prueba (llega como módulo `0000000000`) |
| `ver` | Muestra la configuración actual |
| `pasadas` | Consulta las ventanas de satélite |

Para recibir mensajes reales en tu PC hace falta una URL pública que llegue a `localhost:4100`, por ejemplo un túnel temporal. Esa URL cambia cada vez, así que úsala solo para pruebas puntuales y vuelve a apuntar el Destination a producción.

---

## 17. Firmware

Qué descargar de Device Manager, cómo volver a fábrica y cómo configurar el equipo para energía: [`firmware/LEEME.md`](firmware/LEEME.md).

`firmware/rs485-puente/` es una app de **laboratorio** para el FlexSense: recibe tramas hexadecimales por RS-485 (conversor USR-TCP232-304) y las encola para el satélite. Compilar, cargar, restaurar el firmware de fábrica y conectar el conversor: [`firmware/rs485-puente/LEEME.md`](firmware/rs485-puente/LEEME.md). No es para campo: escucha cada 15 s y gasta batería.

---

## 18. Problemas comunes

| Síntoma | Causa | Solución |
|---|---|---|
| `No arrancó la base. ¿Está abierto Docker Desktop?` | Docker cerrado | Abrir Docker Desktop y repetir `npm run dev` |
| `Falta la variable ... en .env` | `.env` incompleto | Llenarlo según la sección 4.2 |
| Login dice credenciales inválidas con la clave del `.env` | El admin ya existía con otra clave | La clave del `.env` solo vale la primera vez. Cámbiala desde Usuarios o borra esa fila en desarrollo |
| `401` en la consola al abrir la web | Es la consulta de sesión cuando aún no has entrado | Normal |
| Mapa 3D con el globo pero sin países | Falta `public/maplibre/maplibre-gl-worker.js` | `npm install` |
| La web no llega a la API (error de CORS) | `CORS_ORIGINS` no incluye el origen | Desarrollo: `CORS_ORIGINS=http://localhost:8081` |
| El teléfono no conecta | `apiBaseUrl` apunta a `localhost` | Usar la IP del PC (sección 5.2) |
| `port is already allocated` o `EADDRINUSE` | Otro proceso usa 4000, 4100, 5432 u 8081 | Cerrar el proceso o reiniciar el PC |
| `migrar` falla con `Falta DB_PASSWORD_API` | Faltan las claves de producción | Agregar las tres `DB_PASSWORD_*` |
| El CI falla en typecheck con `.css` | Se borró `apps/app/tipos-expo.d.ts` | Restaurarlo: `expo-env.d.ts` no se sube a git |
| El mensaje del dispositivo no aparece | La demora de UltraLite es de horas | Revisar *User Messages History* en Device Manager antes de buscar en la base |

---

## 19. Convenciones

- **Idioma:** código de dominio, comentarios, commits y documentación en español.
- **Commits:** *Conventional Commits* en español (`feat:`, `fix:`, `docs:`, `build:`, `chore:`), un cambio lógico por commit, y CI en verde antes de integrar a `main`.
- **Ramas:** trabajar en una rama (`feat/...`, `fix/...`) y abrir un pull request hacia `main`.
- **Atajos conocidos:** cuando algo se simplifica a propósito, se deja un comentario `shortcut: <límite>, <cuándo mejorarlo>`. Para listarlos: `grep -rn "shortcut:" apps packages scripts`.
- **Expo:** antes de escribir código Expo, lee la documentación de la versión del proyecto (SDK 58) en https://docs.expo.dev. La API cambia entre versiones.
- **Interfaz:** colores solo desde `constants/theme.ts`; objetivos táctiles de al menos 48 px; textos accesibles (`accessibilityLabel`, `aria-checked`, `aria-selected`).
- **Datos:** nunca mostrar un valor sin su hora y su frescura. Nunca inventar un dato: lo desconocido se marca `[COMPLETAR]` en la documentación.
- **Bitácora:** cada jornada con cambios se anota en `docs/bitacora.md` (qué se hizo, commits y estado), sin contraseñas, claves ni direcciones IP del servidor.
- **Dependencias:** versiones fijas en Docker (nunca `latest`). No editar `package-lock.json` a mano.

---

## 20. Documentación

| Documento | Contenido |
|---|---|
| `firmware/LEEME.md` | Firmware de fábrica, compilación y configuración para energía |
| `docs/empalme.md` | Empalme: estado, pendientes paso a paso, accesos y personas |
| `docs/00-contexto-inicial.md` | Análisis de Aquora y datos iniciales (histórico) |
| `docs/bitacora.md` | Estado actual y registro del trabajo por fecha. Empieza por aquí |
| `docs/manual-usuario/` | Manual de usuario de Solora con capturas (Markdown y PDF) |
| `CLAUDE.md` | Contexto completo, requisitos de seguridad S-01 a S-14, decisiones y pendientes |
| `docs/01-myriota.md` | Qué es Myriota y cómo funciona su red |
| `docs/02-reutilizacion.md` | Qué se tomó de Aquora y qué no |
| `docs/03-arquitectura.md` | Arquitectura propuesta |
| `docs/04-formato-del-mensaje.md` | Formato binario del mensaje |
| `docs/05-etapas.md` | Etapas y plan del proyecto |
| `docs/adr/` | Decisiones de arquitectura (estructura, entrada de mensajes, historial) |
| `docs/referencia/myriota-api.md` | API de Myriota y cuerpo real del POST |
| `docs/despliegue.md` | Despliegue en servidor |
| `docs/diagramas/arquitectura-myriota.drawio` | Diagrama editable en draw.io |
| `docs/DES-INF-2026-000_*.pdf` | Informes oficiales del proyecto |
