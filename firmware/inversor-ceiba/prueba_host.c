// Prueba en el PC (sin FlexSense): compila main.c con el SDK simulado y un inversor de mentira,
// corre 45 minutos de ciclos (cada 15 min) e imprime el mensaje en hex. Ese hex es el que usan las pruebas de
// packages/contracts (inversor.test.ts), así firmware y decodificador no se separan.
//
//   gcc -std=gnu99 -Wall -Wextra -I<Flex-SDK>/subprojects/libflex/include
//       -I<Flex-SDK>/lib/modbus/include prueba_host.c -o prueba_host   (todo en una línea)
//   ./prueba_host
//
// Valores simulados: PV1 150,0 V × 8,0 A (1200 W), PV2 apagado; salida 120,0 V × 2,5 A × FP 0,90 (270 W);
// batería 52,0 V y SOC 85,6 %; alimentación 1 («UPS power supply»), batería 3 (flotación), sin alarmas.

#include <assert.h>

#include "main.c"

static time_t reloj = 1796342400;  // 2026-12-04 00:00:00 UTC
static uint8_t ultimo[MENSAJE_BYTES];
static int encolados = 0;

time_t FLEX_TimeGet(void) { return reloj; }
uint32_t FLEX_TickGet(void) { return 0; }
void FLEX_DelayMs(const uint32_t mSec) { (void)mSec; }
int FLEX_SerialInitEx(const FLEX_SerialExOptions Options) { (void)Options; return 0; }
int FLEX_SerialDeinit(void) { return 0; }
int FLEX_SerialRead(uint8_t *Rx, size_t Length) { (void)Rx; (void)Length; return 0; }
int FLEX_SerialWrite(const uint8_t *Tx, size_t Length) { (void)Tx; (void)Length; return 0; }
int FLEX_MessageSlotsFree(void) { return 24; }
size_t FLEX_MessageBytesFree(void) { return 480; }
int FLEX_MessageSchedule(const uint8_t *const Message, const size_t MessageSize) {
  assert(MessageSize == MENSAJE_BYTES);
  memcpy(ultimo, Message, MessageSize);
  return ++encolados;
}
time_t FLEX_ASAP(void) { return 0; }
int FLEX_JobSchedule(const FLEX_ScheduledJob Job, const time_t Time) { (void)Job; (void)Time; return 0; }

MYRIOTA_ModbusHandle MYRIOTA_ModbusInit(const MYRIOTA_ModbusInitOptions options) { (void)options; return 1; }
int MYRIOTA_ModbusEnable(const MYRIOTA_ModbusHandle handle) { (void)handle; return 0; }
int MYRIOTA_ModbusDisable(const MYRIOTA_ModbusHandle handle) { (void)handle; return 0; }

static uint16_t Registro(uint16_t r) {
  switch (r) {
    case 1: return 1;          // alimentación
    case 2: return 3;          // batería en flotación
    case 3: return 0x0001;     // batería conectada, sin alarmas
    case 20021: return 1200;   // V salida 0,1 V
    case 20022: return 25;     // I salida 0,1 A
    case 20024: return 90;     // FP 0,01
    case 20041: return 1500;   // PV1 V
    case 20042: return 80;     // PV1 A
    case 20043: return 12;     // PV1 kW 0,1
    case 20051: return 520;    // batería V
    case 20055: return 856;    // SOC 0,1 %
    default: return 0;
  }
}

int MYRIOTA_ModbusReadInputRegisters(const MYRIOTA_ModbusHandle handle, const MYRIOTA_ModbusDeviceAddress slave,
  const MYRIOTA_ModbusDataAddress addr, const size_t count, uint8_t *const bytes) {
  (void)handle;
  assert(slave == MODBUS_ESCLAVO);
  for (size_t i = 0; i < count; i++) {
    const uint16_t v = Registro((uint16_t)(addr + REG_DESPLAZAMIENTO + i));
    bytes[2 * i] = (uint8_t)(v >> 8);
    bytes[2 * i + 1] = (uint8_t)v;
  }
  return MODBUS_SUCCESS;
}

int main(void) {
  FLEX_AppInit();
  // Ciclos a t = 0, 900, 1800 y 2700 s: el de 900 arma el primer mensaje (PRIMER_MENSAJE_S = 900).
  for (int i = 0; i < 4; i++) {
    reloj = Ciclo();
  }
  assert(encolados == 1);
  assert(Crc8(ultimo, MENSAJE_BYTES - 1) == ultimo[19]);
  printf("HEX ");
  for (int i = 0; i < MENSAJE_BYTES; i++) printf("%02x", ultimo[i]);
  printf("\n");
  return 0;
}
