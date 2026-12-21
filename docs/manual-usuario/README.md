# Manual de usuario de Solora

| | |
|---|---|
| **Código** | DES-MAN-2026-000 (consecutivo pendiente) |
| **Área** | Desarrollo de Software · TELCOBRAS S.A.S. |
| **Sistema** | Solora, web y app Android (diseño «Sala de control», diciembre de 2026) |
| **Dirigido a** | Administradores, Centro Nacional de Monitoreo y usuarios de escuelas y kioscos |
| **Versión** | 1.0 · 21 de diciembre de 2026 |
| **Clasificación** | Interno |
| **Versión para imprimir** | [PDF](DES-MAN-2026-000_Manual-usuario-Solora_v1.0.pdf) |

> **Sobre las capturas.** Se tomaron el 21 de diciembre de 2026 en el entorno de pruebas, con tres equipos simulados (Módulo aaaaaa0001 a 0003), cuentas de ejemplo y ventanas de satélite de ejemplo. En ese entorno el mapa no carga el fondo cartográfico. Los valores que se ven no son mediciones reales.

## Contenido

1. [Para qué sirve Solora y a quién va dirigido](#1-para-qué-sirve-solora-y-a-quién-va-dirigido)
2. [Antes de empezar](#2-antes-de-empezar)
3. [Ingreso y navegación](#3-ingreso-y-navegación)
4. [Panel](#4-panel)
5. [Satélite](#5-satélite)
6. [Mapa](#6-mapa)
7. [Informes](#7-informes)
8. [Usuarios (solo administrador)](#8-usuarios-solo-administrador)
9. [Soporte](#9-soporte)
10. [Perfil y configuración](#10-perfil-y-configuración)
11. [Errores frecuentes](#11-errores-frecuentes)
12. [Preguntas frecuentes](#12-preguntas-frecuentes)
13. [Control de cambios](#13-control-de-cambios)

Los capítulos 1 a 3 son para todos. El capítulo 8 y las secciones marcadas «Solo administrador» le corresponden únicamente al rol Administrador.

---

## 1. Para qué sirve Solora y a quién va dirigido

Solora muestra en un solo tablero el estado de los sistemas solares de escuelas y kioscos rurales, aunque estén donde no llega internet. Cada sede tiene un equipo que lee sus sensores y envía los datos por la red satelital de Myriota; Solora los recibe, los guarda y los muestra en la web y en la app Android.

### Cómo llegan los datos

```mermaid
flowchart LR
  A["Equipo en la sede<br/>lee los sensores"] --> B["Satélite Myriota<br/>demora de 1 a 5 h"]
  B --> C["Servidor Solora<br/>valida y guarda"]
  C --> D["Web y app<br/>tablero e informes"]
```

Tres reglas explican lo que usted verá en pantalla:

- **No es tiempo real.** La red satelital entrega los mensajes entre 1 y 5 horas después de enviados. Una lectura de hace varias horas es normal.
- **La hora es la del equipo.** Cada dato muestra cuándo se midió en la sede, no cuándo llegó. El sistema guarda las dos horas.
- **Un dato viejo se ve viejo.** Si un equipo deja de reportar, Solora lo marca «Con retraso» o «Desactualizado» en vez de mostrar el último valor como si fuera actual.

### Roles

| Rol | Para quién | Qué puede hacer |
|---|---|---|
| **Administrador** | Telcobras y el equipo de soporte | Todo: ve todos los equipos, gestiona usuarios y responde las consultas de Soporte |
| **Centro Nacional de Monitoreo** | Personal que supervisa todas las sedes | Ve y descarga informes de todos los equipos. No gestiona nada |
| **Usuario** | Una escuela o un kiosco | Ve y descarga solo los equipos que el administrador le asignó |

### Módulos

| Módulo | Para qué sirve | Web | App Android |
|---|---|---|---|
| Panel | Estado del equipo de un vistazo: batería, temperatura y actividad | Sí | Sí |
| Satélite | Cuándo pasa el satélite sobre la instalación | Sí | Sí |
| Mapa | Dónde está cada equipo y si está al día | Sí | No |
| Informes | Descarga de lecturas en CSV para Excel | Sí | Solo aviso |
| Usuarios | Crear y editar cuentas (solo administrador) | Sí | Sí |
| Soporte | Consultas con el equipo de soporte | Sí | Sí |
| Perfil | Datos de la cuenta, apariencia y cierre de sesión | Sí | Sí |

---

## 2. Antes de empezar

Para usar Solora necesita una cuenta creada por un administrador y un navegador actualizado o un celular Android.

| Qué necesita | Detalle |
|---|---|
| Cuenta | Correo y contraseña que le entrega el administrador. La contraseña tiene al menos 12 caracteres. Nadie puede registrarse por su cuenta |
| Dirección de la web | [COMPLETAR: dirección pública definitiva de Solora; hoy funciona por la IP del servidor mientras se asigna un subdominio de Telcobras] |
| Navegador | Chrome, Edge o Firefox actualizados. En pantallas de 1366 px de ancho o más, Solora muestra la vista completa de escritorio |
| App Android (opcional) | Se descarga desde el botón «Descargar app para Android» de la página de ingreso ([3.2](#32-instalar-la-app-android)) |
| Equipos asignados | Solo para el rol Usuario: el administrador debe asignarle al menos un equipo; si no, Informes avisa «No tienes dispositivos asignados» |

> **Proteja su cuenta.** No comparta su contraseña. Si cree que alguien más la conoce, pida al administrador que la cambie desde Usuarios. La sesión se cierra sola después de 8 horas.

---

## 3. Ingreso y navegación

### 3.1 Iniciar sesión

1. **Abra la dirección de Solora** en el navegador, o abra la app en el celular. Aparece la página «Inicia sesión».
2. **Escriba su correo y su contraseña.** El icono del ojo muestra u oculta la contraseña.
3. **Pulse «Entrar».** Se abre el Panel con su nombre en el saludo («Hola, …»). Si los datos no coinciden, aparece un aviso rojo encima del formulario ([capítulo 11](#11-errores-frecuentes)).

![Página de ingreso de Solora en la web](capturas/escritorio-01-login.jpg)

*Figura 1. Página de ingreso en la web. Debajo del formulario está el correo de ayuda centrodegestion@telcobras.com.*

> **Límite de intentos.** Después de 10 intentos fallidos en un minuto, Solora pide esperar: «Demasiados intentos. Espera un minuto e inténtalo de nuevo.»

### 3.2 Instalar la app Android

1. **Abra la página de ingreso desde el navegador del celular** y pulse **«Descargar app para Android»**, debajo del formulario. El botón solo aparece cuando el servidor tiene la app publicada.
2. **Abra el archivo descargado e instálelo.** Android puede pedir permiso para instalar apps de origen desconocido, y Play Protect puede mostrar un aviso porque la app no está en Google Play. Acepte solo si descargó el archivo desde la página de Solora.
3. **Abra Solora e inicie sesión** con el mismo correo y contraseña de la web.

> **Si ya tenía una versión anterior.** La versión de diciembre de 2026 está firmada distinto a la anterior. Desinstale la app vieja antes de instalar la nueva; si no, Android no deja actualizarla.

### 3.3 Moverse entre módulos

En computador el menú está siempre a la izquierda; en celular se abre con el botón de tres rayas.

| Elemento | Dónde está y qué hace |
|---|---|
| Menú lateral | Izquierda, en grafito. Lleva a Panel, Satélite, Mapa, Informes, Usuarios, Soporte y Perfil. El módulo abierto se ve resaltado en naranja con una marca a la derecha |
| Espacio de trabajo | Encima del menú: nombre de la cuenta y «Mi instalación» |
| Botón de menú (tres rayas) | Celular y pantallas medianas: abre el menú como un cajón; se cierra tocando fuera de él. En pantallas medianas contrae el menú a solo iconos |
| Sol y luna | Arriba a la derecha: cambian entre tema claro y oscuro |
| Círculo con su inicial | Arriba a la derecha: abre Perfil |
| Cerrar sesión | Al final del menú lateral y en Perfil |

| Ingreso en el celular | Panel en el celular | Menú abierto |
|---|---|---|
| ![Ingreso en el celular](capturas/movil-01-login.jpg) | ![Panel en el celular](capturas/movil-02-panel.jpg) | ![Menú abierto en el celular](capturas/movil-03-menu.jpg) |

*Figura 2. La app en el celular: ingreso, Panel y menú abierto con el botón de tres rayas.*

El menú no muestra Usuarios a quien no es administrador, y la app Android no muestra Mapa.

---

## 4. Panel

El Panel responde en segundos si el equipo está reportando y cómo está. Es la primera pantalla después de ingresar.

![Panel de Solora en escritorio](capturas/escritorio-02-panel.jpg)

*Figura 3. Panel en escritorio, tema claro. Arriba, el saludo, el estado del dato y la siguiente ventana de satélite.*

### Qué muestra

| Zona | Qué significa |
|---|---|
| Estado y última lectura | Debajo del saludo: si el dato está al día y hace cuánto se midió |
| Siguiente ventana de satélite | Cuánto falta para que pase el satélite y a qué hora. Al pulsarla se abre Satélite |
| Batería | Voltaje de la última lectura (por ejemplo 3,58 V en el celular) |
| Temperatura | Temperatura de la última lectura del sensor, en °C, con su estado |
| Generación actual y rendimiento diario | Energía del sistema solar. Hoy los equipos aún no envían energía: ver «Dato de prueba» |
| Historial | Curva por rango: **24 h**, **7 días** o **30 días**. Pase el cursor por la curva para leer un punto |
| Actividad reciente | Últimos mensajes recibidos, con temperatura, voltaje, equipo y hora |
| Tu instalación | Cuántos equipos tiene la cuenta |

### Estado del dato

El estado depende de cuánto hace que el equipo midió, no de cuándo llegó el mensaje.

| Estado | Edad de la lectura | Qué hacer |
|---|---|---|
| 🟢 **Al día** | Hasta 14 horas | Nada. Es lo normal con la red satelital |
| 🟡 **Con retraso** | Más de 14 y hasta 37 horas | Esperar el siguiente pase. Si sigue igual al día siguiente, abrir una consulta en Soporte |
| 🔴 **Desactualizado** | Más de 37 horas | El equipo dejó de reportar. Abrir una consulta en Soporte indicando el equipo |
| ⚪ **Sin hora confiable** | El equipo envió una hora imposible | Abrir una consulta en Soporte: el reloj del equipo necesita revisión |

> **Dato de prueba.** Las tarjetas con la etiqueta «DATO DE PRUEBA» o «Valor de ejemplo» (porcentaje de batería, generación, rendimiento, historial de generación y «Consejo Solora») muestran valores de ejemplo mientras los equipos no envíen esas medidas. No los use para tomar decisiones. Temperatura, voltaje y actividad reciente sí son datos reales del equipo.

![Panel en tema oscuro](capturas/escritorio-12-panel-oscuro.jpg)

*Figura 4. El mismo Panel en tema oscuro ([capítulo 10](#10-perfil-y-configuración)).*

---

## 5. Satélite

Satélite dice cuándo pasará el satélite de Myriota sobre la instalación en los próximos 3 días. Sirve para saber cuándo puede llegar el siguiente dato.

![Módulo Satélite en escritorio](capturas/escritorio-04-satelite.jpg)

*Figura 5. Satélite en escritorio, con ventanas de ejemplo: próxima ventana, elevación máxima y pases de hoy.*

| Zona | Qué significa |
|---|---|
| Próxima ventana | Cuánto falta, hora de inicio y fin, y duración. «Pase en curso» indica que el satélite está visible ahora |
| Elevación máxima | Altura del satélite sobre el horizonte, de 0° a 90°. A mayor elevación, mejor la señal. El esquema lo dibuja |
| Pases de hoy | Cada pase con su hora, duración y elevación. «Mayor elevación» señala el mejor del día. Los de días siguientes aparecen agrupados debajo |
| Telemetría LEO | Tarjetas de ejemplo («DATO DE PRUEBA»): Myriota no entrega esas métricas a Solora |

> **Una ventana no es una promesa.** Que pase el satélite no garantiza que el equipo envíe en ese momento; el mensaje puede tardar de 1 a 5 horas en llegar. Si la pantalla dice «No se pudo consultar las pasadas de satélite» o «Sin ventanas en los próximos 3 días», el servidor no obtuvo el calendario de Myriota o la sede aún no está configurada.

| Satélite en el celular |
|---|
| <img src="capturas/movil-04-satelite.jpg" alt="Satélite en el celular" width="280"> |

---

## 6. Mapa

Mapa ubica cada equipo y muestra con un color si está al día. Solo está en la web.

![Módulo Mapa](capturas/escritorio-05-mapa.jpg)

*Figura 6. Mapa con tres equipos simulados. En el entorno de pruebas no cargó el fondo cartográfico; en el servidor el mapa se ve completo.*

1. **Revise el resumen.** En **Dispositivos instalados**, las etiquetas cuentan cuántos equipos están al día, con retraso y desactualizados.
2. **Pulse un equipo de la lista.** El mapa se acerca a ese equipo. Un equipo que nunca envió ubicación aparece con la nota «sin ubicación».
3. **Use los controles del mapa.** Arriba a la izquierda: **+** y **−** para acercar y alejar, y la brújula para volver al norte.

Debajo de la lista, **Ventanas de satélite** resume la próxima ventana y las de hoy.

---

## 7. Informes

Informes descarga las lecturas de un equipo en un archivo CSV que se abre en Excel. La descarga funciona en la web; la app Android muestra el aviso «La descarga de informes está disponible en la versión web».

![Módulo Informes](capturas/escritorio-06-informes.jpg)

*Figura 7. Informes: elegir el equipo, el rango de días y descargar.*

1. **Elija el dispositivo** en `Informes → 1. Dispositivo`. Solo aparecen los equipos que usted puede ver.
2. **Elija el rango de días.** Pulse **Últimos 7 días**, **Últimos 30 días** o **Este mes**, o escriba las fechas en **Desde** y **Hasta** con el formato AAAA-MM-DD (por ejemplo 2026-11-18). Ambos días se incluyen completos. Máximo 366 días.
3. **Pulse «Descargar CSV».** El navegador descarga `informe_<equipo>_<desde>_<hasta>.csv`.

### Contenido del archivo

Una fila por lectura y una columna por dato, con separador punto y coma y coma decimal, listo para Excel en español.

| Columna | Qué contiene |
|---|---|
| Hora de medición (Colombia) | Cuándo midió el equipo |
| Hora de llegada (Colombia) | Cuándo llegó el mensaje a Solora |
| Temperatura (°C) | Temperatura del sensor |
| Batería (mV) | Voltaje en milivoltios (3584 mV = 3,58 V) |
| Latitud y Longitud | Ubicación que reportó el equipo |

Una celda vacía significa que el equipo no reportó ese dato en esa lectura.

---

## 8. Usuarios (solo administrador)

Usuarios define quién entra a Solora, con qué rol y qué equipos ve. Solo el rol Administrador ve este módulo.

![Lista de cuentas](capturas/escritorio-07-usuarios.jpg)

*Figura 8. Lista de cuentas con su rol y la cantidad de equipos asignados.*

### Crear una cuenta

1. **Pulse «Nuevo usuario»** (`Usuarios → Nuevo usuario`). Se abre el formulario.
2. **Llene nombre, correo y contraseña.** La contraseña debe tener al menos 12 caracteres. Entréguela a la persona por un canal privado.
3. **Elija el rol:** Administrador, Usuario o Centro Nacional de Monitoreo ([capítulo 1](#roles)).
4. **Marque los dispositivos que puede ver.** Necesario para el rol Usuario; los otros roles ven todos los equipos.
5. **Pulse «Crear usuario».** La cuenta aparece en la lista. Si el correo ya existe, Solora avisa «Ya existe una cuenta con ese correo».

![Formulario de nuevo usuario](capturas/escritorio-08-usuario-nuevo.jpg)

*Figura 9. Formulario «Nuevo usuario» con rol y dispositivos.*

### Editar o desactivar una cuenta

1. **Pulse el lápiz de la cuenta.** Puede cambiar nombre, rol y dispositivos. Para cambiar la contraseña escriba una nueva; déjela vacía para conservar la actual.
2. **Pulse «Guardar cambios».** Una cuenta desactivada queda en la lista con la marca «Desactivada» y puede volver a activarse.

> **Antes de desactivar.** Al apagar **Cuenta activa**, la persona pierde el acceso de inmediato. Usted no puede quitarse su propio rol de administrador ni desactivar su propia cuenta.

| Usuarios en el celular | Nuevo usuario en el celular |
|---|---|
| <img src="capturas/movil-07-usuarios.jpg" alt="Usuarios en el celular" width="260"> | <img src="capturas/movil-08-usuario-nuevo.jpg" alt="Nuevo usuario en el celular" width="260"> |

---

## 9. Soporte

Soporte es el canal para pedir ayuda dentro de Solora: la persona escribe una consulta y el equipo de soporte responde en la misma pantalla. Si prefiere correo, escriba a centrodegestion@telcobras.com.

### Abrir una consulta

1. **Pulse «Nueva consulta»** (`Soporte → Nueva consulta`).
2. **Escriba el asunto y el mensaje.** Asunto corto (por ejemplo «El panel no muestra datos») y el detalle en el mensaje. Si es sobre un equipo, elíjalo en **¿Sobre qué dispositivo?**; si no, deje «Ninguno en particular».
3. **Pulse «Enviar consulta».** La consulta aparece en su lista como «Esperando a soporte». Cuando soporte conteste, cambia a «Soporte respondió».

![Lista de consultas](capturas/escritorio-09-soporte.jpg)

*Figura 10. Lista de consultas con los filtros del administrador.*

![Conversación de una consulta](capturas/escritorio-10-soporte-conversacion.jpg)

*Figura 11. Una consulta abierta: lista a la izquierda y conversación a la derecha, con la casilla de respuesta.*

### Estados de una consulta

| Lo que ve el usuario | Lo que ve el administrador | Significa |
|---|---|---|
| Esperando a soporte | Por responder | El último mensaje es del usuario |
| Soporte respondió | Esperando al usuario | El último mensaje es de soporte |
| Resuelto | Resuelto | Cerrada. El usuario abre una nueva si necesita más ayuda |

### Responder consultas (solo administrador)

El administrador ve las consultas de todas las cuentas. Los filtros **Por responder**, **Esperando al usuario**, **Resueltos** y **Todos** ordenan el trabajo; al entrar, la pantalla muestra «Por responder».

1. **Abra la consulta.** Arriba se ve quién la abrió, su correo, su rol y el equipo relacionado.
2. **Escriba en «Respuesta» y pulse «Enviar».** La consulta pasa a «Esperando al usuario».
3. **Pulse «Marcar como resuelto» cuando termine.** Una consulta resuelta ya no recibe mensajes. Si hace falta, el administrador la vuelve a abrir con **Reabrir**.

| Consultas en el celular | Conversación en el celular |
|---|---|
| <img src="capturas/movil-09-soporte.jpg" alt="Soporte en el celular" width="260"> | <img src="capturas/movil-10-soporte-conversacion.jpg" alt="Conversación en el celular" width="260"> |

---

## 10. Perfil y configuración

Perfil muestra su cuenta, deja elegir cómo se ve Solora y tiene el botón para cerrar sesión.

![Perfil y configuración](capturas/escritorio-11-perfil.jpg)

*Figura 12. Perfil: datos de la cuenta, preferencias, apariencia y cierre de sesión.*

| Sección | Qué hace |
|---|---|
| Datos de la cuenta | Nombre, rol y correo |
| Apariencia | **Sistema** sigue el tema del equipo (automático), **Claro** para el día y **Oscuro** para la noche. También se cambia con el sol y la luna de la barra superior |
| Preferencias y seguridad | Editar perfil, contraseña y notificaciones aparecen como «Pronto»: aún no están disponibles. Mientras tanto, esos cambios los hace el administrador; pídalos en Soporte |
| Cerrar sesión | Sale de Solora en ese navegador o celular |

| Tema oscuro en escritorio | Tema oscuro en el celular |
|---|---|
| ![Soporte en tema oscuro](capturas/escritorio-13-soporte-oscuro.jpg) | <img src="capturas/movil-12-panel-oscuro.jpg" alt="Panel oscuro en el celular" width="240"> |

---

## 11. Errores frecuentes

| Síntoma | Causa | Solución |
|---|---|---|
| «Credenciales inválidas» | Correo o contraseña mal escritos | Revise con el icono del ojo. Si la olvidó, pida una nueva al administrador |
| «Tu cuenta está desactivada.» | Un administrador apagó la cuenta | Escriba a centrodegestion@telcobras.com |
| «Demasiados intentos. Espera un minuto…» | Más de 10 intentos fallidos en un minuto | Espere un minuto y vuelva a intentar |
| Lo saca de Solora sin aviso | La sesión venció (8 horas) o la cuenta cambió | Inicie sesión de nuevo |
| El Panel dice «Con retraso» o «Desactualizado» | El equipo no ha reportado (sin energía, sin cielo despejado o falla) | Espere el siguiente pase; si dura más de un día, abra una consulta en Soporte |
| «No se pudo consultar las pasadas de satélite» | El servidor no obtuvo el calendario de Myriota | Vuelva más tarde. Si persiste, avise a Soporte |
| No aparece Mapa en la app | Mapa es solo de la web | Abra Solora en un navegador |
| No aparece Usuarios | Su rol no es Administrador | Es lo esperado |
| «No tienes dispositivos asignados» | Cuenta de rol Usuario sin equipos | Pida al administrador que le asigne su equipo |
| «Usa el formato AAAA-MM-DD» | Fecha mal escrita en Informes | Escriba año-mes-día, por ejemplo 2026-11-18 |
| Android no deja instalar la nueva app | Hay una versión anterior con otra firma | Desinstale la app vieja e instale la nueva |
| No aparece el botón «Descargar app para Android» | El servidor no tiene la app publicada | Pídala a Soporte |

---

## 12. Preguntas frecuentes

**¿Por qué el dato más reciente es de hace varias horas?**
Porque la red satelital no es de tiempo real: el equipo envía unas 4 veces al día y cada mensaje tarda de 1 a 5 horas en llegar. Hasta 14 horas se considera «Al día».

**¿Los porcentajes de batería y la generación son reales?**
Todavía no. Mientras el equipo no envíe esas medidas, Solora las marca «DATO DE PRUEBA». La temperatura y el voltaje sí son reales.

**¿En qué hora están los informes?**
En hora de Colombia. El archivo trae la hora en que midió el equipo y la hora en que llegó el mensaje.

**¿Puedo ver un equipo que no me asignaron?**
No. Para el rol Usuario, un equipo ajeno no aparece en ningún módulo. El administrador decide la asignación.

**¿Cómo cambio mi contraseña?**
Por ahora, pidiéndola al administrador por Soporte. El cambio desde Perfil está marcado «Pronto».

---

## 13. Control de cambios

| Versión | Fecha | Cambio | Autor |
|---|---|---|---|
| 1.0 | 21/12/2026 | Primera versión, con el diseño «Sala de control» de la web y la app Android | Desarrollo de Software |

### Cómo actualizar las capturas

Las capturas se toman con el entorno de desarrollo y datos simulados: `npm run dev`, luego `npm run simular -- --historia 48`, e iniciar sesión con la cuenta de `SEED_USER_EMAIL`. Escritorio a 1440 × 900 px y celular a 412 × 915 px. Los avisos rojos de desarrollo que React Native muestra abajo a la izquierda no forman parte de la interfaz y no deben salir en las capturas.
