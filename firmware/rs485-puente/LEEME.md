# Puente RS-485 → satélite (prueba de laboratorio) — RETIRADO

> **No cargar este firmware para medir energía.** El inversor es esclavo Modbus y no manda nada solo; este código espera tramas y escucha cada 15 s, lo que agota la batería (observación de Myriota, 10/12/2026). Se reemplaza por [`inversor-ceiba`](../inversor-ceiba/LEEME.md). Queda solo como registro de la prueba de noviembre.

App para el FlexSense que recibe tramas hex por RS-485 desde el conversor USR-TCP232-304 y las encola para el satélite. Solo para laboratorio: escucha cada 15 s y gasta batería.

Fuente: Flex SDK 2.6 (https://github.com/Myriota/Flex-SDK), ejemplos `rs485_rs232` y `message`. Compilado y cargado en el FlexSense `00fabf525b` (noviembre de 2026): recibió una trama por RS-485 y respondió `OK 0`. Falta confirmar que esa trama llegó a Myriota Cloud.

Descarga de binarios, restauración y configuración para energía: [../LEEME.md](../LEEME.md).

## 0. Antes de tocar el equipo: respaldo del tracker

Descarga el binario de fábrica en Device Manager → «Download Binaries» → tracker (4 mensajes/día). Guárdalo. Sirve para dejar el equipo como estaba.

## 1. Compilar (Windows con Docker Desktop y VS Code)

1. `git clone https://github.com/Myriota/Flex-SDK.git` en una carpeta fuera de este repo.
2. Abrir esa carpeta en VS Code → «Reopen in Container».
3. Copiar `main.c` de esta carpeta encima de `src/main.c` del SDK.
4. En la terminal del contenedor:
   ```
   python scripts/download_binaries.py        # pide usuario de Device Manager
   meson --cross-file ./flex-crossfile.ini build
   meson compile -C build
   ```
5. Sale `build/user_application.with_network_info.bin`.

## 2. Cargar en el FlexSense (PowerShell en Windows, cable USB-C de datos)

Desde la carpeta del SDK, con Python 3.10 o superior y `pip install -r requirements.txt`:

```
python .\scripts\updater.py -f .\subprojects\libflex\system_image\system_image-*.bin
python .\scripts\updater.py -m .\build\user_application.with_network_info.bin
```

La primera línea (imagen del sistema) va solo si la versión del equipo no coincide con la del SDK. Si se carga la imagen, hay que cargar después la aplicación.

Notas: si la compilación falla con «Failed to merge the network info», los scripts del SDK quedaron con finales de línea CRLF (`git config core.autocrlf false` en el SDK y restaurar los archivos). Si `updater.py` se queda en «Please connect/reconnect», indicar el puerto (`-p COM4` en el PC de la prueba) y encender el equipo con su botón.

## 3. Conversor

Web del conversor (de fábrica 192.168.0.7, usuario y clave admin/admin; poner el PC en 192.168.0.x): puerto serie 115200, 8 datos, sin paridad, 1 parada; modo TCP Server, puerto 23.

Cableado: A → gris, B → blanco, G → negro con línea blanca.

## 4. Enviar una trama

```
python enviar_trama.py 0102A0FF --ip 192.168.0.7 --puerto 23
```

`OK <id>` = encolada. Luego el FlexSense debe ir a cielo abierto; el mensaje llega a Myriota en 1 a 5 h. Cada trama gasta cupo diario (~1,5 kB/día): enviar pocas.

## 5. Volver a fábrica

```
python .\scripts\updater.py -m <binario tracker descargado>.bin
```

o con DeviceAssist / FlexAssist (pestaña de actualización). Si el binario descargado no dice `with_network_info`, cargarlo con FlexAssist.
