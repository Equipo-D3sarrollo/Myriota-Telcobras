// Formato del mensaje satelital del inversor CEIBA (inti), versión 1. 20 bytes, little-endian.
// Lo decodifica packages/contracts/src/inversor.ts: si cambias algo aquí, cambia allá y sube la versión.
//
//  byte  campo                     tipo  unidad / notas
//  0     tipo                      u8    0xE1 = inversor CEIBA v1 (el tracker de fábrica no tiene este byte)
//  1     secuencia                 u8    sube 1 por mensaje
//  2-5   hora                      u32   epoch UTC del equipo al armar el mensaje
//  6-8   energía FV acumulada      u24   Wh, estimada (suma de V×I de PV1 y PV2 cada MUESTREO_S, 15 min);
//                                        vuelve a 0 al pasar 16 777 215 y al reiniciar el equipo
//  9-10  potencia FV               u16   W  = PV1 V×I + PV2 V×I                    (0xFFFF = sin dato)
//  11-12 potencia de carga         u16   W  = V salida × I salida × FP salida       (0xFFFF = sin dato)
//  13-14 voltaje de batería        u16   0,1 V (registro 20051)                     (0xFFFF = sin dato)
//  15    voltaje de salida AC      u8    V entero (registro 20021)                   (0xFF = sin dato)
//  16    SOC                       u8    % entero (registro 20055)                   (0xFF = sin dato)
//  17    estado                    u8    bits 0-2 modo de alimentación (registro 1; 7 = sin dato)
//                                        bits 3-5 estado de batería (registro 2; 7 = sin dato)
//                                        bit 6 telemetría sin dato (falló la lectura Modbus)
//                                        bit 7 contador de energía reiniciado (primer mensaje tras arrancar)
//  18    alarmas                   u8    ver ALARMA_* (resumen de los registros 3 a 7)
//  19    CRC-8                     u8    polinomio 0x07, inicio 0x00, sobre los bytes 0 a 18

#ifndef MENSAJE_INVERSOR_H
#define MENSAJE_INVERSOR_H

#include <stddef.h>
#include <stdint.h>

#define MENSAJE_TIPO_INVERSOR_V1 0xE1
#define MENSAJE_BYTES 20

#define SIN_DATO_U16 0xFFFF
#define SIN_DATO_U8 0xFF
#define SIN_DATO_ESTADO 7  // en los campos de 3 bits del byte de estado

#define ESTADO_TELEMETRIA_SIN_DATO 0x40
#define ESTADO_CONTADOR_REINICIADO 0x80

#define ALARMA_FALLA_INVERSOR 0x01       // reg 3 bit 2
#define ALARMA_SOBRETEMPERATURA 0x02     // reg 3 bit 3, reg 5 bits 0/5/15, reg 6 bit 6
#define ALARMA_SOBRECARGA 0x04           // reg 3 bits 9/10
#define ALARMA_CORTO_SALIDA 0x08         // reg 3 bit 13
#define ALARMA_BATERIA_BAJA 0x10         // reg 3 bit 7, reg 4 bits 5/6
#define ALARMA_FALLA_FV 0x20             // reg 3 bits 8/14, reg 5 bit 2
#define ALARMA_OTRA 0x40                 // cualquier otro bit de nivel «Alarm» del mapa, o batería desconectada
#define ALARMA_MUESTRAS_PERDIDAS 0x80    // alguna muestra de energía no se pudo leer desde el mensaje anterior

typedef struct {
  uint8_t secuencia;
  uint32_t hora;
  uint32_t energia_wh;  // se mandan los 24 bits bajos
  uint16_t potencia_fv_w;
  uint16_t potencia_carga_w;
  uint16_t voltaje_bateria_dv;
  uint8_t voltaje_salida_v;
  uint8_t soc;
  uint8_t estado;
  uint8_t alarmas;
} LecturaInversor;

static inline uint8_t Crc8(const uint8_t *Datos, size_t Largo) {
  uint8_t crc = 0;
  for (size_t i = 0; i < Largo; i++) {
    crc ^= Datos[i];
    for (int b = 0; b < 8; b++) crc = (crc & 0x80) ? (uint8_t)((crc << 1) ^ 0x07) : (uint8_t)(crc << 1);
  }
  return crc;
}

static inline void PonerU16(uint8_t *P, uint16_t V) {
  P[0] = (uint8_t)V;
  P[1] = (uint8_t)(V >> 8);
}

static inline void EmpaquetarLectura(const LecturaInversor *L, uint8_t Out[MENSAJE_BYTES]) {
  Out[0] = MENSAJE_TIPO_INVERSOR_V1;
  Out[1] = L->secuencia;
  Out[2] = (uint8_t)L->hora;
  Out[3] = (uint8_t)(L->hora >> 8);
  Out[4] = (uint8_t)(L->hora >> 16);
  Out[5] = (uint8_t)(L->hora >> 24);
  Out[6] = (uint8_t)L->energia_wh;
  Out[7] = (uint8_t)(L->energia_wh >> 8);
  Out[8] = (uint8_t)(L->energia_wh >> 16);
  PonerU16(&Out[9], L->potencia_fv_w);
  PonerU16(&Out[11], L->potencia_carga_w);
  PonerU16(&Out[13], L->voltaje_bateria_dv);
  Out[15] = L->voltaje_salida_v;
  Out[16] = L->soc;
  Out[17] = L->estado;
  Out[18] = L->alarmas;
  Out[19] = Crc8(Out, MENSAJE_BYTES - 1);
}

// Resume las palabras de estado (registros 3 a 7 del mapa V1.6) en el byte de alarmas.
// Bits de nivel «Alarm» por registro según el mapa; los de nivel «Info» se ignoran.
#define MASCARA_ALARMA_R3 0xFFFE  // bit 0 es «batería conectada» (1 = normal): se trata aparte
#define MASCARA_ALARMA_R4 0xE261  // bits 0, 5, 6, 9, 13, 14, 15
#define MASCARA_ALARMA_R5 0xEE37  // bits 0, 1, 2, 4, 5, 9, 10, 11, 13, 14, 15
#define MASCARA_ALARMA_R6 0x0047  // bits 0, 1, 2, 6
#define MASCARA_ALARMA_R7 0x023E  // bits 1, 2, 3, 4, 5, 9

static inline uint8_t ResumirAlarmas(uint16_t R3, uint16_t R4, uint16_t R5, uint16_t R6, uint16_t R7) {
  uint8_t a = 0;
  // Lo que ya cae en una categoría propia, para no contarlo dos veces en ALARMA_OTRA.
  uint16_t r3 = R3 & MASCARA_ALARMA_R3, r4 = R4 & MASCARA_ALARMA_R4, r5 = R5 & MASCARA_ALARMA_R5;
  uint16_t r6 = R6 & MASCARA_ALARMA_R6, r7 = R7 & MASCARA_ALARMA_R7;
  if (r3 & (1u << 2)) a |= ALARMA_FALLA_INVERSOR;
  if ((r3 & (1u << 3)) || (r5 & ((1u << 0) | (1u << 5) | (1u << 15))) || (r6 & (1u << 6)))
    a |= ALARMA_SOBRETEMPERATURA;
  if (r3 & ((1u << 9) | (1u << 10))) a |= ALARMA_SOBRECARGA;
  if (r3 & (1u << 13)) a |= ALARMA_CORTO_SALIDA;
  if ((r3 & (1u << 7)) || (r4 & ((1u << 5) | (1u << 6)))) a |= ALARMA_BATERIA_BAJA;
  if ((r3 & ((1u << 8) | (1u << 14))) || (r5 & (1u << 2))) a |= ALARMA_FALLA_FV;
  r3 &= (uint16_t)~((1u << 2) | (1u << 3) | (1u << 7) | (1u << 8) | (1u << 9) | (1u << 10) | (1u << 13) | (1u << 14));
  r4 &= (uint16_t)~((1u << 5) | (1u << 6));
  r5 &= (uint16_t)~((1u << 0) | (1u << 2) | (1u << 5) | (1u << 15));
  r6 &= (uint16_t)~(1u << 6);
  if (r3 || r4 || r5 || r6 || r7 || !(R3 & 1u)) a |= ALARMA_OTRA;
  return a;
}

#endif
