// RETIRADO (10/12/2026): no usar en campo. Reemplazado por firmware/inversor-ceiba (ver su LEEME.md).
// Puente RS-485 -> satélite para la prueba de laboratorio con el conversor USR-TCP232-304.
// Basado en examples/rs485_rs232 y examples/message del Flex SDK 2.6 (Myriota, BSD-3-Clause-Attribution).
//
// Diferencia con el ejemplo: no usa el pin de despertar (Digital I/O 1). Cada POLL_S segundos
// abre el RS-485, anuncia "READY\n" y escucha RECEIVE_TIMEOUT_MS. El PC responde con una trama
// en hexadecimal terminada en "\n" (máx. 20 bytes = 40 caracteres), p. ej. "0102A0FF\n".
// La trama se encola para el satélite tal cual y se contesta "OK <id>\n" o "ERR <motivo>\n".
//
// shortcut: escucha cada 15 s y gasta batería; sirve para laboratorio, no para campo. En campo
// usar el pin de despertar o leer el medidor por Modbus en horario fijo.

#include <stdio.h>
#include <string.h>
#include "flex.h"

#define APPLICATION_NAME "Telcobras RS485 puente"
#define BAUDRATE 115200
#define POLL_S 15
#define RECEIVE_TIMEOUT_MS 3000
#define MSG_MAX 20              // tamaño óptimo de UltraLite
#define LINE_MAX (MSG_MAX * 2)  // dos caracteres hex por byte

static void Reply(const char *Text) { FLEX_SerialWrite((const uint8_t *)Text, strlen(Text)); }

static int HexValue(uint8_t C) {
  if (C >= '0' && C <= '9') return C - '0';
  C |= 0x20;  // minúscula
  if (C >= 'a' && C <= 'f') return C - 'a' + 10;
  return -1;
}

// Lee una línea hasta '\n'. Ignora '\r' y espacios. Devuelve la longitud, -1 si no llegó nada
// a tiempo, -2 si la línea es muy larga.
static int ReadLine(uint8_t *Line) {
  const uint32_t start = FLEX_TickGet();
  int count = 0;
  while (FLEX_TickGet() - start < RECEIVE_TIMEOUT_MS) {
    uint8_t ch;
    if (FLEX_SerialRead(&ch, 1) != 1) continue;
    if (ch == '\n') return count;
    if (ch == '\r' || ch == ' ') continue;
    if (count == LINE_MAX) return -2;
    Line[count++] = ch;
  }
  return -1;
}

// Convierte "0102A0" en {0x01, 0x02, 0xA0}. Devuelve bytes, o -1 si no es hex válido.
static int HexDecode(const uint8_t *Line, int Length, uint8_t *Out) {
  if (Length == 0 || Length % 2 != 0) return -1;
  for (int i = 0; i < Length; i += 2) {
    const int hi = HexValue(Line[i]);
    const int lo = HexValue(Line[i + 1]);
    if (hi < 0 || lo < 0) return -1;
    Out[i / 2] = (uint8_t)((hi << 4) | lo);
  }
  return Length / 2;
}

static void Handle(const uint8_t *Line, int Length) {
  uint8_t msg[MSG_MAX];
  const int size = HexDecode(Line, Length, msg);
  if (size < 0) {
    Reply("ERR hex\n");
    return;
  }
  // Cola llena: el SDK pisaría un mensaje viejo. Mejor avisar y no perder nada en silencio.
  if (FLEX_MessageSlotsFree() == 0 || FLEX_MessageBytesFree() < (size_t)size) {
    Reply("ERR cola llena\n");
    return;
  }
  const int id = FLEX_MessageSchedule(msg, (size_t)size);
  char text[32];
  if (id < 0) {
    snprintf(text, sizeof(text), "ERR schedule %d\n", id);
  } else {
    snprintf(text, sizeof(text), "OK %d\n", id);
    printf("Trama encolada id=%d, %d bytes\n", id, size);
  }
  Reply(text);
}

static time_t Poll(void) {
  if (FLEX_SerialInit(FLEX_SERIAL_PROTOCOL_RS485, BAUDRATE) != 0) {
    printf("No se pudo abrir el RS-485\n");
    return FLEX_SecondsFromNow(POLL_S);
  }
  Reply("READY\n");
  uint8_t line[LINE_MAX];
  const int length = ReadLine(line);
  if (length == -2) Reply("ERR larga\n");
  else if (length >= 0) Handle(line, length);
  FLEX_SerialDeinit();
  return FLEX_SecondsFromNow(POLL_S);
}

void FLEX_AppInit() {
  printf("%s\n", APPLICATION_NAME);
  FLEX_JobSchedule(Poll, FLEX_ASAP());
}
