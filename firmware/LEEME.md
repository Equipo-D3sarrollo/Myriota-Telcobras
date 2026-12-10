# Firmware del FlexSense: fábrica, restauración y energía

Equipo: Myriota FlexSense `00fabf525b` (red UltraLite).

**Estado al 30 de noviembre de 2026:** tiene cargado el firmware de prueba [`rs485-puente`](rs485-puente/LEEME.md), que escucha cada 15 s y gasta batería. Para la medición de energía hay que cargarle un firmware nuevo.

**3 de diciembre de 2026:** está listo el firmware [`inversor-ceiba`](inversor-ceiba/LEEME.md), que lee el inversor CEIBA por Modbus y manda energía, potencias, batería y alarmas. Falta probarlo con el inversor real (prueba de campo del 4/12).

**10 de diciembre de 2026:** Myriota revisó `rs485-puente` y recomendó no usarlo (el inversor es esclavo Modbus; sondear cada 15 s agota la batería). Queda retirado. `inversor-ceiba` ya sigue sus recomendaciones; se bajó la lectura a una cada 15 min.

## 1. Descargar el firmware de fábrica

Sitio: **Device Manager** de Myriota (portal web, con la cuenta de la empresa) → **Download Binaries** → tabla **«Myriota FlexSense»**. La otra tabla, «UltraLite Developer Tool Kit», es para otra placa: **no usarla**.

| Archivo (versiones vistas en noviembre de 2026) | Para qué | ¿Hace falta? |
|---|---|---|
| `tracker_4_messages-v1.6.0-8c37873-FlexSense.bin` | Aplicación de fábrica «tracker», 4 mensajes al día | **Sí**, para volver a fábrica |
| `system_image-2.2.0-FlexSense.bin` | Imagen del sistema | **Sí**; el equipo traía la v2.1.2 y el tracker 1.6.0 probablemente la requiere |
| `parser.js` y `unpack.py` (fila Tracker) | Formato del mensaje de fábrica | Solo como referencia; `packages/contracts` ya lo decodifica |
| `ble_firmware-v1.1.0-FlexSense.bin` | Firmware Bluetooth | No: el equipo ya tenía esa versión |
| `tracker_8_messages-…`, `sensor_4_20ma_…`, `pulse_counter_…` | Otras aplicaciones de referencia (8 mensajes, 4-20 mA, pulsos) | Solo si se usa esa función. Pasar a 8 mensajes al día tiene costo |

- El equipo vino con el tracker **1.4.1** y Myriota publica el **1.6.0**: al restaurar queda en una versión más nueva. El decodificador del proyecto entiende ambas (la 1.6.0 agrega la batería).
- Myriota indica que estas aplicaciones son para pruebas de laboratorio, no para producción.
- Los binarios no se guardan en este repositorio.

## 2. Volver a fábrica

1. Conectar el FlexSense al PC con un cable USB-C de datos y encenderlo con su botón.
2. Cargar la imagen del sistema y la aplicación, con la app **DeviceAssist** / **FlexAssist** (pestaña de actualización). Los binarios descargados no dicen `with_network_info`, por eso se cargan con esa herramienta.
3. Verificar en FlexAssist que muestre 4 mensajes al día, dejarlo a cielo abierto y revisar *User Messages History* (llega en horas).

Este procedimiento no se probó: el equipo no se ha restaurado.

## 3. Compilar firmware propio (Flex SDK)

Probado en Windows con el SDK **2.6.1**.

1. `git clone https://github.com/Myriota/Flex-SDK.git` fuera de este repositorio. En Windows: `git config core.autocrlf false` dentro del clon y restaurar los archivos (si no, falla «Failed to merge the network info»).
2. Abrirlo en VS Code → «Reopen in Container» (necesita Docker).
3. En el contenedor:
   ```
   python scripts/download_binaries.py        # pide el usuario de Device Manager (el propio, no uno compartido)
   meson --cross-file ./flex-crossfile.ini build
   meson compile -C build
   ```
   `download_binaries.py` baja `system_image-2.2.0-FlexSense.bin` y `libflex-v1.8.0.a`.
4. La aplicación es `src/main.c`; sale `build/user_application.with_network_info.bin`.
5. En PowerShell, desde la carpeta del SDK (`pip install -r requirements.txt`):
   ```
   python .\scripts\updater.py -f .\subprojects\libflex\system_image\system_image-2.2.0-FlexSense.bin -p COM4
   python .\scripts\updater.py -m .\build\user_application.with_network_info.bin -p COM4
   ```
   La primera línea solo si la versión de imagen del equipo no coincide. `COM4` fue el puerto en el PC de la prueba.

## 4. Configurarlo para energía (pendiente)

> Para el **inversor CEIBA** ya existe [`inversor-ceiba`](inversor-ceiba/LEEME.md). Esta sección queda para el medidor Datasol Light, que sigue sin mapa de registros.

Camino propuesto: `medidor PPKW ⟶ Datasol Light ⟶ RS485 Modbus ⟶ FlexSense ⟶ satélite`. **Falta el mapa de registros Modbus** del Datasol Light (pedirlo a Excelec).

**Punto de partida:** el SDK trae `examples/modbus/main.c`, que lee un sensor Modbus RTU por RS485 y encola el mensaje 4 veces al día. La compilación de `src/main.c` ya enlaza la librería Modbus, así que se puede copiar ese archivo sobre `src/main.c` y adaptarlo. **No se ha compilado ni probado como aplicación del proyecto.**

| Qué cambiar en el ejemplo | En el ejemplo | Para energía |
|---|---|---|
| `baud_rate` y paridad | 9600 | Según el manual de Excelec |
| `slave` (dirección) | `0x01` | La del Datasol |
| `addr` y número de registros | `0x0000`, 2 registros | Mapa de registros: voltaje, corriente, potencia, kWh acumulado |
| `read_temperature_and_humidity` y `Message` | Temperatura y humedad | Variables de energía, en **20 bytes** como máximo |
| Alimentación `FLEX_POWER_OUT_12V` | Alimenta el sensor solo al leer | El Datasol usa 12-24 VDC y registra datos: darle fuente propia; no alimentarlo desde el FlexSense sin verificar consumo |
| `MESSAGES_PER_DAY` | 4 | 4 (más tiene costo) |

El mensaje del ejemplo ocupa 17 bytes, de los cuales 8 son la posición. En un sitio fijo se puede quitar la posición para ganar espacio (propuesta). Debe incluir un byte de tipo o versión para distinguirlo del tracker.

Antes de programar el equipo, probar las lecturas Modbus desde un PC con el conversor USR-TCP232-304. Después: decodificador en `packages/contracts`, worker, base, API y web (ver `docs/empalme.md`, 3.3).
