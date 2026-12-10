// Lectura del inversor CEIBA (inti Photovoltaics) por Modbus RTU / RS-485 y envío por satélite Myriota.
// Basado en examples/modbus del Flex SDK 2.6.1 (Myriota, BSD-3-Clause-Attribution).
//
// Qué hace:
//   - Cada MUESTREO_S (15 min) hace UNA lectura de PV1 y PV2 (voltaje y corriente) y suma la energía FV generada.
//     El mapa de registros V1.6 no trae energía acumulada (kWh): por eso se estima aquí.
//     Entre lecturas el RS-485 queda apagado (FLEX_SerialDeinit) y el equipo duerme.
//   - Al armar el mensaje lee además estado, salida y batería (3 solicitudes más) y lo empaqueta todo en
//     UN solo paquete de 20 B.
//   - El primer mensaje sale PRIMER_MENSAJE_S después de arrancar (útil en la prueba de campo) y luego
//     MENSAJES_POR_DIA veces al día. Formato de 20 bytes en mensaje.h.
//   - No escribe nada en el inversor: solo usa la función 04 (leer input registers).
//
// Mapa: «MODBUS REGISTER MAP V1.6», inti Photovoltaics. Telemetría con función 04 en 20001 y siguientes;
// estado y alarmas en los registros 1 a 7 (el mapa no dice la función: se asume 04, como el resto).

#include <inttypes.h>
#include <stdbool.h>
#include <stdio.h>
#include <string.h>

#include "flex.h"
#include "mensaje.h"
#include "myriota/modbus.h"

// ---------------------------------------------------------------------------------------------
// Configuración. Dirección, velocidad y RTU son los de fábrica según el manual del CEIBA (menú 44:
// «1 - 96 rTU»). Lo marcado [COMPLETAR] no está en el manual ni en el mapa: confirmarlo en campo con
// leer_modbus.py antes de compilar (ver LEEME.md, paso 1).
// ---------------------------------------------------------------------------------------------
#define APPLICATION_NAME "Telcobras inversor CEIBA v1"

#define MODBUS_ESCLAVO 1                       // menú 44 del inversor (0-32; fábrica 1)
#define MODBUS_BAUDIOS 9600                    // menú 44 del inversor (fábrica 96 = 9600)
#define MODBUS_PARIDAD FLEX_SERIAL_PARITY_NONE  // [COMPLETAR] se supone 8N1 (8 datos, sin paridad, 1 parada)
#define MODBUS_TIMEOUT_MS 1000
#define MODBUS_REINTENTOS 3

// El mapa numera los registros 20001, 20002… Se manda «número del mapa − REG_DESPLAZAMIENTO».
// 0: se manda 20001 tal cual (0x4E21). 1: se manda 20000. [COMPLETAR] según la prueba con el PC.
#define REG_DESPLAZAMIENTO 0

// Recomendación de Myriota (10/12/2026): una solicitud Modbus por período de lectura, nada de sondeo
// continuo, y como máximo ~15 paquetes de 20 B o 1000 B al día.
#define MUESTREO_S 900            // cada 15 min se mide la potencia FV para sumar energía (96 lecturas/día)
#define PRIMER_MENSAJE_S 900      // primer mensaje 15 min después de arrancar
#define MENSAJES_POR_DIA 4        // 4 x 20 B = 80 B/día; más mensajes tienen costo en Myriota

_Static_assert(MENSAJES_POR_DIA <= 15, "Myriota recomienda máximo 15 paquetes de 20 B al día");
_Static_assert(MENSAJES_POR_DIA * MENSAJE_BYTES <= 1000, "Myriota recomienda máximo 1000 B al día");
_Static_assert(MUESTREO_S >= 300, "no leer el inversor más de cada 5 min: gasta batería");

// Registros del mapa V1.6 (número del mapa, antes del desplazamiento).
#define REG_ESTADO_INICIO 1       // 1 modo de alimentación, 2 estado batería, 3 a 7 alarmas
#define REG_ESTADO_CANT 7
#define REG_SALIDA_INICIO 20021   // V, I, f, FP, S, P, Q, % carga
#define REG_SALIDA_CANT 8
#define REG_FV_INICIO 20041       // PV1 V, I, P, PV2 V, I, P
#define REG_FV_CANT 6
#define REG_BATERIA_INICIO 20051  // V, I, temperatura, autonomía, SOC
#define REG_BATERIA_CANT 5

// ---------------------------------------------------------------------------------------------

typedef struct {
  uint32_t baudios;
  uint32_t timeout_ms;
} ContextoSerial;

static ContextoSerial contexto_serial = {MODBUS_BAUDIOS, MODBUS_TIMEOUT_MS};
static MYRIOTA_ModbusHandle modbus;

// Energía FV acumulada desde el arranque, en W·s (se manda en Wh).
static uint64_t energia_ws = 0;
static bool hay_muestra_previa = false;
static uint32_t potencia_previa_w = 0;
static time_t hora_muestra_previa = 0;
static bool muestras_perdidas = false;
static bool primer_mensaje = true;
static time_t proximo_mensaje = 0;
static uint8_t secuencia = 0;

static int SerialInit(void *const Ctx) {
  const ContextoSerial *const s = Ctx;
  const FLEX_SerialExOptions opciones = {
    .protocol = FLEX_SERIAL_PROTOCOL_RS485,
    .baud_rate = s->baudios,
    .parity = MODBUS_PARIDAD,
    .databits = FLEX_SERIAL_DATABITS_EIGHT,
    .stopbits = FLEX_SERIAL_STOPBITS_ONE,
  };
  return FLEX_SerialInitEx(opciones);
}

static void SerialDeinit(void *const Ctx) {
  (void)Ctx;
  FLEX_SerialDeinit();
}

static ssize_t SerialRead(void *const Ctx, uint8_t *const Buffer, const size_t Count) {
  const ContextoSerial *const s = Ctx;
  uint8_t *actual = Buffer;
  const uint8_t *const fin = Buffer + Count;
  const uint32_t inicio = FLEX_TickGet();
  while (FLEX_TickGet() - inicio <= s->timeout_ms && actual < fin) {
    const int n = FLEX_SerialRead(actual, 1);
    if (n < 0) return -1;
    actual += n;
  }
  return actual - Buffer;
}

static ssize_t SerialWrite(void *const Ctx, const uint8_t *const Buffer, const size_t Count) {
  (void)Ctx;
  const int r = FLEX_SerialWrite(Buffer, Count);
  return r != FLEX_SUCCESS ? r : (ssize_t)Count;
}

// Lee Cantidad registros con la función 04 desde el número del mapa Inicio. true si respondió bien.
static bool LeerRegistros(uint16_t Inicio, uint8_t Cantidad, uint16_t *Valores) {
  uint8_t bytes[2 * 16];
  if (Cantidad > 16) return false;
  const MYRIOTA_ModbusDataAddress direccion = (MYRIOTA_ModbusDataAddress)(Inicio - REG_DESPLAZAMIENTO);
  int r = -1;
  for (int intento = 0; intento < MODBUS_REINTENTOS; intento++) {
    r = MYRIOTA_ModbusReadInputRegisters(modbus, MODBUS_ESCLAVO, direccion, Cantidad, bytes);
    if (r == MODBUS_SUCCESS) break;
    FLEX_DelayMs(200);
  }
  if (r != MODBUS_SUCCESS) {
    printf("Modbus: registro %u x%u fallo %d\n", (unsigned)Inicio, (unsigned)Cantidad, r);
    return false;
  }
  for (uint8_t i = 0; i < Cantidad; i++) Valores[i] = (uint16_t)((bytes[2 * i] << 8) | bytes[2 * i + 1]);
  return true;
}

// Potencia FV en W a partir de PV1 y PV2 (voltaje 0,1 V × corriente 0,1 A = 0,01 W).
static uint32_t PotenciaFv(const uint16_t *Fv) {
  return ((uint32_t)Fv[0] * Fv[1] + (uint32_t)Fv[3] * Fv[4]) / 100;
}

static uint16_t Saturar16(uint32_t V) { return V >= SIN_DATO_U16 ? SIN_DATO_U16 - 1 : (uint16_t)V; }

// Suma la energía del intervalo desde la muestra anterior (trapecio). Un hueco largo no se inventa:
// se descarta y se marca ALARMA_MUESTRAS_PERDIDAS.
static void Integrar(uint32_t PotenciaW, time_t Ahora) {
  if (hay_muestra_previa) {
    const int64_t dt = (int64_t)Ahora - (int64_t)hora_muestra_previa;
    if (dt > 0 && dt <= 3 * MUESTREO_S) {
      energia_ws += (uint64_t)(potencia_previa_w + PotenciaW) * (uint64_t)dt / 2;
    } else {
      muestras_perdidas = true;
    }
  }
  hay_muestra_previa = true;
  potencia_previa_w = PotenciaW;
  hora_muestra_previa = Ahora;
}

static void ArmarYEncolar(const uint16_t *Fv, bool FvOk) {
  LecturaInversor l = {0};
  l.secuencia = secuencia++;
  l.hora = (uint32_t)FLEX_TimeGet();
  l.energia_wh = (uint32_t)(energia_ws / 3600);

  uint16_t estado[REG_ESTADO_CANT], salida[REG_SALIDA_CANT], bateria[REG_BATERIA_CANT];
  const bool estado_ok = LeerRegistros(REG_ESTADO_INICIO, REG_ESTADO_CANT, estado);
  const bool salida_ok = LeerRegistros(REG_SALIDA_INICIO, REG_SALIDA_CANT, salida);
  const bool bateria_ok = LeerRegistros(REG_BATERIA_INICIO, REG_BATERIA_CANT, bateria);
  const bool telemetria_ok = FvOk && salida_ok && bateria_ok;

  if (telemetria_ok) {
    l.potencia_fv_w = Saturar16(PotenciaFv(Fv));
    // V salida 0,1 V × I salida 0,1 A × FP 0,01 = 0,0001 W
    l.potencia_carga_w = Saturar16((uint32_t)(((uint64_t)salida[0] * salida[1] * salida[3]) / 10000));
    l.voltaje_bateria_dv = bateria[0] >= SIN_DATO_U16 ? SIN_DATO_U16 - 1 : bateria[0];
    const uint32_t vsal = (salida[0] + 5u) / 10u;
    l.voltaje_salida_v = vsal >= SIN_DATO_U8 ? SIN_DATO_U8 - 1 : (uint8_t)vsal;
    const uint32_t soc = (bateria[4] + 5u) / 10u;
    l.soc = soc > 100 ? SIN_DATO_U8 : (uint8_t)soc;
  } else {
    l.potencia_fv_w = SIN_DATO_U16;
    l.potencia_carga_w = SIN_DATO_U16;
    l.voltaje_bateria_dv = SIN_DATO_U16;
    l.voltaje_salida_v = SIN_DATO_U8;
    l.soc = SIN_DATO_U8;
    l.estado |= ESTADO_TELEMETRIA_SIN_DATO;
  }

  if (estado_ok) {
    l.estado |= (uint8_t)(estado[0] > 6 ? SIN_DATO_ESTADO : estado[0]);
    l.estado |= (uint8_t)((estado[1] > 6 ? SIN_DATO_ESTADO : estado[1]) << 3);
    l.alarmas = ResumirAlarmas(estado[2], estado[3], estado[4], estado[5], estado[6]);
  } else {
    l.estado |= SIN_DATO_ESTADO | (SIN_DATO_ESTADO << 3);
  }
  if (muestras_perdidas) l.alarmas |= ALARMA_MUESTRAS_PERDIDAS;
  if (primer_mensaje) l.estado |= ESTADO_CONTADOR_REINICIADO;

  uint8_t mensaje[MENSAJE_BYTES];
  EmpaquetarLectura(&l, mensaje);

  // Cola llena: el SDK pisaría un mensaje viejo. Se avisa por consola y no se encola.
  if (FLEX_MessageSlotsFree() == 0 || FLEX_MessageBytesFree() < sizeof(mensaje)) {
    printf("Cola llena: mensaje %u no encolado\n", (unsigned)l.secuencia);
    return;
  }
  const int id = FLEX_MessageSchedule(mensaje, sizeof(mensaje));
  if (id < 0) {
    printf("No se pudo encolar: %d\n", id);
    return;
  }
  // Solo se limpian las banderas cuando el mensaje quedó encolado.
  muestras_perdidas = false;
  primer_mensaje = false;
  printf("Mensaje %u encolado (id %d): ", (unsigned)l.secuencia, id);
  for (size_t i = 0; i < sizeof(mensaje); i++) printf("%02x", mensaje[i]);
  printf("\n  energia %" PRIu32 " Wh, FV %u W, carga %u W, bateria %u dV, salida %u V, SOC %u, estado 0x%02x, "
         "alarmas 0x%02x\n",
    l.energia_wh, (unsigned)l.potencia_fv_w, (unsigned)l.potencia_carga_w, (unsigned)l.voltaje_bateria_dv,
    (unsigned)l.voltaje_salida_v, (unsigned)l.soc, (unsigned)l.estado, (unsigned)l.alarmas);
}

static time_t Ciclo(void) {
  const time_t ahora = FLEX_TimeGet();
  MYRIOTA_ModbusEnable(modbus);

  uint16_t fv[REG_FV_CANT] = {0};
  const bool fv_ok = LeerRegistros(REG_FV_INICIO, REG_FV_CANT, fv);
  if (fv_ok) {
    const uint32_t p = PotenciaFv(fv);
    Integrar(p, ahora);
    printf("Muestra: PV1 %u dV %u dA, PV2 %u dV %u dA -> %" PRIu32 " W, energia %" PRIu32 " Wh\n",
      (unsigned)fv[0], (unsigned)fv[1], (unsigned)fv[3], (unsigned)fv[4], p, (uint32_t)(energia_ws / 3600));
  } else {
    muestras_perdidas = true;
    hay_muestra_previa = false;  // el hueco no se integra
  }

  if (ahora >= proximo_mensaje) {
    ArmarYEncolar(fv, fv_ok);
    proximo_mensaje = ahora + 24 * 3600 / MENSAJES_POR_DIA;
  }

  MYRIOTA_ModbusDisable(modbus);
  return ahora + MUESTREO_S;
}

void FLEX_AppInit() {
  printf("%s: esclavo %d, %d baudios, desplazamiento %d\n", APPLICATION_NAME, MODBUS_ESCLAVO, MODBUS_BAUDIOS,
    REG_DESPLAZAMIENTO);

  const MYRIOTA_ModbusInitOptions opciones = {
    .framing_mode = MODBUS_FRAMING_MODE_RTU,
    .serial_interface =
      {
        .ctx = &contexto_serial,
        .init = SerialInit,
        .deinit = SerialDeinit,
        .read = SerialRead,
        .write = SerialWrite,
      },
  };
  modbus = MYRIOTA_ModbusInit(opciones);
  if (modbus <= 0) {
    printf("No se pudo iniciar Modbus: %d\n", modbus);
    return;
  }

  proximo_mensaje = FLEX_TimeGet() + PRIMER_MENSAJE_S;
  FLEX_JobSchedule(Ciclo, FLEX_ASAP());
}
