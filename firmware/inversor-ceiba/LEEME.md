# Firmware del FlexSense para el inversor CEIBA (inti)

Lee el inversor CEIBA por **Modbus RTU / RS-485** y manda por satélite Myriota, 4 veces al día, un mensaje de 20 bytes con:

- **Energía FV generada** (Wh, acumulada desde que arrancó el firmware).
- Potencia FV y potencia de carga (W), voltaje de batería, voltaje de salida AC y SOC.
- Modo de alimentación, estado de la batería y un resumen de alarmas.

Sigue la recomendación de Myriota (10/12/2026): basado en `examples/modbus` del SDK, una solicitud por período de lectura, el RS-485 apagado entre lecturas y todas las respuestas en un solo paquete de 20 B.

Reemplaza al firmware de prueba [`rs485-puente`](../rs485-puente/LEEME.md), que no le pregunta nada al inversor. Solo lee (función 04): no escribe nada en el inversor.

| Archivo | Qué es |
|---|---|
| `main.c` | La aplicación. La configuración está arriba, en los `#define` |
| `mensaje.h` | Formato del mensaje de 20 B, byte por byte. Lo decodifica `packages/contracts/src/inversor.ts` |
| `prueba_host.c` | Prueba en el PC sin FlexSense: corre `main.c` contra un inversor simulado |
| `leer_modbus.py` | Lee el inversor desde el PC por el conversor USR (paso 1) |

## Lo que hay que saber antes

1. **El CEIBA no da energía acumulada (kWh).** El mapa de registros V1.6 solo trae potencias. El firmware mide V×I de PV1 y PV2 cada 15 minutos y suma la energía. Es una **estimación**: sirve para ver cuánto genera cada día, no es un medidor certificado. Si el FlexSense se reinicia, el contador vuelve a 0 y el mensaje lo avisa.
2. **Configuración del puerto RS-485 del inversor.** Se ve en el panel del CEIBA, **menú 44** «485». De fábrica muestra `1 - 96 rTU`: dirección **1**, **9600** baudios, modo **RTU**. El firmware viene con eso. Si en el panel sale otra cosa, cambiar `MODBUS_ESCLAVO` o `MODBUS_BAUDIOS` en `main.c` (o dejar el panel en `1 - 96 rTU`). El modo tiene que ser **RTU**, no ASCII.
3. **Dos datos que ni el manual ni el mapa dicen**, marcados `[COMPLETAR]` en `main.c` y que se confirman en el paso 1:

   | Dato | Valor supuesto | `#define` |
   |---|---|---|
   | Paridad y bits de parada | 8N1 (sin paridad, 1 parada) | `MODBUS_PARIDAD` |
   | Cómo se numeran los registros: ¿se pide `20001` o `20000`? | `20001` | `REG_DESPLAZAMIENTO` (0 o 1) |

4. El mapa no dice con qué función se leen el estado y las alarmas (registros 1 a 7). Se usa la 04, como el resto. Si en el paso 1 la 04 no responde en el registro 1, avisar antes de cargar.
5. **No alimentar el inversor desde el FlexSense.** El inversor tiene su propia energía; solo se unen A, B y tierra.

## Cableado (manual del CEIBA, «Cables de comunicación»)

El CEIBA tiene **dos** conectores RJ45: **RS485** y **BMS**. Usar el que dice **RS485**. El BMS es para la batería: no conectar nada ahí.

Se arma un cable de red (RJ45) cortado por un extremo, con la norma de colores T568B:

| Pin RJ45 del CEIBA | Color del cable | Señal | Conversor USR (prueba con PC) | FlexSense |
|---|---|---|---|---|
| 1 | naranja y blanco | A | **A** | **gris** |
| 2 | naranja | B | **B** | **blanco** |
| 7 u 8 | marrón y blanco / marrón | GND | **G** | **negro con línea blanca** |

Los pines 3 a 6 no se usan. Los colores del FlexSense son los del cable de la prueba de noviembre con el `rs485-puente` (A gris, B blanco, tierra negro con línea blanca). Si nadie responde, lo más común es A y B invertidos: cambiarlos no daña nada.

## Paso 1. Confirmar los datos con el PC (antes de tocar el FlexSense)

Con el conversor USR-TCP232-304 **alimentado a 5 V** (acepta solo 5-7 V DC) y el script [`leer_modbus.py`](leer_modbus.py) de esta carpeta (el mismo de la prueba de campo; solo lee).

1. En el panel del CEIBA, menú 44: anotar lo que muestra (de fábrica `1 - 96 rTU`).
2. En la web del conversor (`http://192.168.0.7`), puerto serie en **9600, 8 datos, sin paridad, 1 parada** (o la velocidad que mostró el menú 44).
3. Cablear el conversor al RJ45 **RS485** del CEIBA como en la tabla de cableado.
4. Confirmar que responde en la dirección del menú 44:
   ```
   python leer_modbus.py buscar --desde 1 --hasta 3 --registro 20001
   ```
   Si nadie responde: invertir A y B y repetir. Después probar paridad par (Even) en el conversor. Anotar lo que funcione.
5. Ver cómo numera los registros (cambia `N` por el esclavo encontrado):
   ```
   python leer_modbus.py leer --esclavo N --funcion 4 --registro 20020 --cantidad 9
   ```
   Comparar con la pantalla del inversor. El voltaje de salida viene en décimas (120,0 V se lee `1200`) y la frecuencia en centésimas (60 Hz se lee `6000`):
   - Si el voltaje aparece en **`reg 20021`** y la frecuencia en **`reg 20023`** → `REG_DESPLAZAMIENTO 0` (lo que trae el firmware).
   - Si aparecen **una posición antes** (`20020` y `20022`) → `REG_DESPLAZAMIENTO 1`.
6. Probar el estado y la FV:
   ```
   python leer_modbus.py leer --esclavo N --funcion 4 --registro 1 --cantidad 7
   python leer_modbus.py leer --esclavo N --funcion 4 --registro 20041 --cantidad 6 --cada 10 --csv fv.csv
   ```
   (con desplazamiento 1, restar 1 a los dos registros). Tomar foto de la pantalla del inversor al mismo tiempo para comparar.

Si algún dato no coincide con el supuesto, cambiarlo en `main.c` antes de compilar.

## Paso 2. Compilar en Windows

Hace falta **Docker Desktop** (gratis, sin cuenta) y **Git**. No hace falta VS Code.

1. Bajar el SDK de Myriota en una carpeta fuera de este repositorio (PowerShell):
   ```
   cd $HOME\Desktop
   git clone https://github.com/Myriota/Flex-SDK.git
   cd Flex-SDK
   git config core.autocrlf false
   git checkout -- .
   ```
   Las dos últimas líneas evitan el error «Failed to merge the network info» por finales de línea de Windows.
2. Copiar `main.c` **y** `mensaje.h` de esta carpeta a `Flex-SDK\src\` (reemplazar `main.c`). `prueba_host.c` no se copia.
   ```
   copy $HOME\Desktop\Myriota-Telcobras\firmware\inversor-ceiba\main.c src\
   copy $HOME\Desktop\Myriota-Telcobras\firmware\inversor-ceiba\mensaje.h src\
   ```
   (ajustar la ruta si el repositorio está en otra carpeta).
3. Crear la imagen de compilación (solo la primera vez, tarda unos minutos):
   ```
   docker build -t flex-sdk -f .devcontainer\Containerfile .
   ```
4. Entrar al contenedor con la carpeta del SDK montada:
   ```
   docker run --rm -it -v "${PWD}:/sdk" -w /sdk flex-sdk bash
   ```
5. Dentro del contenedor:
   ```
   python scripts/download_binaries.py        # solo la primera vez; pide el usuario de Device Manager
   meson setup --cross-file ./flex-crossfile.ini build
   meson compile -C build
   exit
   ```
   Si ya existe la carpeta `build` de una compilación anterior, basta con `meson compile -C build`.
6. Sale `build\user_application.with_network_info.bin`.

## Paso 3. Cargar en el FlexSense

Con Python 3.10 o superior en Windows. Desde la carpeta `Flex-SDK`, en PowerShell (no en el contenedor):

```
pip install -r requirements.txt
python .\scripts\updater.py -m .\build\user_application.with_network_info.bin -p COM4
```

- `COM4` fue el puerto en la prueba anterior. Si cambia, verlo en el Administrador de dispositivos → Puertos (COM y LPT).
- Si se queda en «Please connect/reconnect», encender el equipo con su botón.
- Si el equipo pide otra imagen del sistema, cargarla primero y luego repetir la línea de arriba:
  ```
  python .\scripts\updater.py -f .\subprojects\libflex\system_image\system_image-2.2.0-FlexSense.bin -p COM4
  ```

## Paso 4. Verificar

1. Con el USB conectado, abrir la consola del equipo (115200 baudios):
   ```
   python -m serial.tools.miniterm COM4 115200
   ```
   Al arrancar debe decir `Telcobras inversor CEIBA v1: esclavo 1, 9600 baudios, desplazamiento 0`. Cada 15 minutos aparece una línea `Muestra: PV1 … W, energia … Wh`. Si sale `Modbus: registro … fallo`, revisar cableado y los datos del paso 1. Salir con `Ctrl+]`.
2. A los **15 minutos** de arrancar encola el primer mensaje e imprime su hex y los valores (`Mensaje 0 encolado …`). Comparar con la pantalla del inversor.
3. Dejar el FlexSense **a cielo abierto**. El mensaje llega a Myriota en 1 a 5 horas y a Solora por el Destination. En la base queda en la tabla `lecturas_inversor`.

## Configuración que se puede cambiar

| `#define` | Valor | Para qué |
|---|---|---|
| `MUESTREO_S` | 900 | Cada cuánto se mide la potencia FV para sumar energía. Más seguido = energía más exacta y más consumo de batería. El firmware no deja bajarlo de 300 |
| `PRIMER_MENSAJE_S` | 900 | Primer mensaje a los 15 min de arrancar, para la prueba |
| `MENSAJES_POR_DIA` | 4 | 80 B/día. Myriota recomienda máximo 15 paquetes o 1000 B al día; el firmware no compila si se pasa |

Si se cambia el formato del mensaje (`mensaje.h`), hay que cambiar el decodificador (`packages/contracts/src/inversor.ts`) y usar otro byte de tipo.

## Prueba en el PC (sin FlexSense)

Con `gcc` (Linux, WSL o el contenedor del paso 2), desde esta carpeta:

```
gcc -std=gnu99 -Wall -Wextra -I<Flex-SDK>/subprojects/libflex/include -I<Flex-SDK>/lib/modbus/include prueba_host.c -o prueba_host
./prueba_host
```

Simula 15 minutos con 1200 W de FV e imprime el mensaje `e1000406126b2c0100b0040e01080278569900c5`. Ese mismo hex está en las pruebas del decodificador, así que si alguien cambia el firmware sin cambiar el decodificador, una de las dos pruebas falla.

## Qué se probó y qué no

- Compila sin advertencias con `arm-none-eabi-gcc` 13.2 (el mismo del SDK) y las opciones del SDK (`-Wall -Wextra -Werror`, Cortex-M4). No se enlazó con `libflex.a` porque esa librería se baja con la cuenta de Device Manager.
- `prueba_host.c` corre la lógica completa contra un inversor simulado y el decodificador de Solora lee bien su mensaje.
- **No se ha probado con el inversor real ni cargado en el FlexSense.** Esa es la prueba de campo.
