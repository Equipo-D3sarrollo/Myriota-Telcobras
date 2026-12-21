# Bitácora del proyecto Solora (Myriota)

Registro del trabajo para seguimiento del equipo de TELCOBRAS S.A.S. Lo más reciente va primero.

- **Responsable:** Diego Andrés Pesillo Montilla.
- **Asistente de desarrollo:** Claude Code. Los commits que hizo el asistente llevan la línea `Co-Authored-By`.
- **Fuentes:** historial de git (los códigos entre paréntesis son commits) y reportes diarios. La fecha de un commit puede ser posterior al día en que se hizo el trabajo.
- **No escribir aquí** contraseñas, claves, tokens ni direcciones IP del servidor.

Detalle técnico: [README](../README.md) y [informe de auditoría](DES-INF-2026-000_Auditoria-y-contexto_v1.0.pdf).

## Estado (30 de noviembre de 2026)

| Tema | Estado |
|---|---|
| Aplicativo web y app Android | Funcionan en el equipo de desarrollo |
| Prueba de envío por RS-485 y satélite | Exitosa |
| Servidor | Máquina virtual creada y credenciales recibidas; falta el despliegue |
| Dominio y certificado válido | Pendiente |
| Lectura del medidor de energía por Modbus | Pendiente: falta el mapa de registros |
| Cotización de equipos | En curso |
| Empalme | Documentado en [empalme.md](empalme.md) |

## Registro

### 21/12/2026
- Manual de usuario de Solora en [docs/manual-usuario](manual-usuario/README.md) (Markdown con capturas del diseño «Sala de control», web y celular) y su versión PDF `DES-MAN-2026-000`. Falta la dirección pública definitiva y el consecutivo del código.

### 18/12/2026
- APK lista para compilarse contra el subdominio (`npm run apk -- --api https://<dominio>`). Nuevas opciones del script: `--ca` para una APK de prueba contra el servidor por IP (confía en la raíz propia de Caddy), firma con clave propia por variables `SOLORA_KEYSTORE*` y copia en `descargas/solora.apk`.
- Botón «Descargar app para Android» en el login de la web; aparece solo si el servidor tiene `descargas/solora.apk` (Caddy la sirve en `/descargas/`).

### 10/12/2026
- Myriota revisó `firmware/rs485-puente`: el inversor es esclavo Modbus (hay que pedirle los datos) y sondear cada 15 s agota la batería. Se marca como retirado.
- `firmware/inversor-ceiba` ya seguía sus recomendaciones (basado en `examples/modbus`, un solo paquete de 20 B, 4 al día = 80 B/día). Se bajó la lectura de cada 5 a cada 15 min y el firmware no compila si se pasa de 15 paquetes o 1000 B al día.

### 03/12/2026
- Recibido el mapa de registros Modbus V1.6 del inversor inti CEIBA. No trae energía acumulada (kWh), solo potencias.
- Nuevo firmware `firmware/inversor-ceiba`: lee el CEIBA por Modbus RTU y manda 4 mensajes de 20 B al día (energía FV estimada, potencias, batería, salida, SOC, estado y alarmas). Compila con el compilador ARM del SDK y se probó en el PC contra un inversor simulado; falta la prueba con el inversor real.
- Decodificador `packages/contracts/src/inversor.ts`, tabla `lecturas_inversor` y permisos. 48 pruebas.
- Del manual del CEIBA: puerto RS485 en RJ45 (pin 1 A, pin 2 B, pines 7-8 GND) y menú 44 con dirección 1, 9600 baudios y RTU de fábrica. Pendiente de confirmar en campo: paridad y numeración de registros (20001 o 20000).

### 30/11/2026
- Empalme del proyecto: nuevo `docs/empalme.md`, `CLAUDE.md` reescrito (el anterior queda en `docs/00-contexto-inicial.md`).
- Corregido el HTTPS al publicar por IP sin dominio (`TLS_INTERNO`).
- Documentado el firmware del FlexSense (`firmware/LEEME.md`) y generado el informe de empalme en PDF.
- Verificado un clon limpio (instalación, tipos y 40 pruebas) y que ningún secreto esté en el historial de git.

### 27/11/2026
- Revisión de las indicaciones de Pedro sobre el servidor: Ubuntu Server, 3 GB de RAM, 60 GB de disco ampliable, publicación temporal por IP y acceso SSH solo desde redes autorizadas.
- Enviado el correo de cesión de la cuenta de Claude, con copia a gerencia.
- Subidos a GitHub los cambios del 25/11.
- Creada esta bitácora y enlazada en el README y en CLAUDE.md.
- Recibidas las credenciales del servidor.

### 26/11/2026
- Revisión de las fichas técnicas del inversor inti CEIBA, el medidor Excelec PPKW 1F2H 2W y el Datasol Light. El Datasol Light tiene RS485 con Modbus y entrega voltaje, corriente, potencia y energía.
- Preparada la búsqueda de cotizaciones.

### 25/11/2026
- Confirmada en Myriota Cloud la llegada del dato de prueba enviado por RS-485.
- El aplicativo pasa a llamarse Solora, con favicon e ícono de Android (`f0340b9`, `cc58c11`).
- Primera app Android instalable, probada en un celular, con video en el inicio de sesión (`8d04969`).
- Comando `npm run apk` para generar el instalador (`3eef454`, `cb98d55`).

### 24/11/2026
- Prueba RS-485 → FlexSense → satélite, con apoyo de Guido en las conexiones físicas (`39c9478`).
- Roles, usuarios, soporte y pantallas de mapa, satélite, informes y perfil (`b0b4e26`, `4bd48ce`).
- Despliegue con Docker y HTTPS, probado en el equipo de desarrollo (`2e3354b`).
- Mejoras de accesibilidad y seguridad; corregida una vulnerabilidad crítica de la librería del mapa y la integración continua (`5233675`, `ac46fdb`).
- Usuarios de base de datos con permisos mínimos y simulador de datos de prueba (`bcbf606`, `5cffba7`, `7646675`).
- README, informes de compras y despliegue, e informe de auditoría (`b303c80`, `48191e0`).

### 12/11/2026
- Próximas pasadas del satélite, inicio de sesión y panel de monitoreo (`a9c95af`, `5b3c12d`).

### 10 y 11/11/2026
- Base de datos, recepción de mensajes de Myriota, decodificación y API de lecturas (`1e6123b`, `d668026`, `b055fbc`, `aeaff25`, `9545043`, `e55ff77`).

### 09/11/2026
- Integración continua en GitHub y decodificador del mensaje del dispositivo (`666e3a3`, `f544b1e`).

### 05 y 06/11/2026
- Estructura del proyecto, documentación de Myriota, arquitectura y formato del mensaje (`f6fbed1` a `544f9c5`).
