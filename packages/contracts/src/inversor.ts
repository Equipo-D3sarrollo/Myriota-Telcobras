/**
 * Decodificador del mensaje del firmware `firmware/inversor-ceiba` (inversor CEIBA de inti por Modbus).
 * 20 B, little-endian; el formato manda en `firmware/inversor-ceiba/mensaje.h`.
 * Byte 0 = 0xE1 (tipo y versión) y byte 19 = CRC-8 (poli 0x07) de los bytes 0 a 18.
 *
 * Regla del tablero: un valor sin dato llega como null, nunca como número.
 */
export type RechazoInversor =
  | 'HEX_INVALIDO'
  | 'LONGITUD_INESPERADA'
  | 'TIPO_DESCONOCIDO'
  | 'CRC_INVALIDO'
  | 'HORA_INVALIDA'
  | 'HORA_FUTURA'
  | 'FUERA_DE_RANGO';

export const TIPO_INVERSOR_V1 = 0xe1;
const BYTES = 20;
const EPOCH_MINIMO = 1_577_836_800; // 2020-01-01
const SIN_DATO_U16 = 0xffff;
const SIN_DATO_U8 = 0xff;
const SIN_DATO_3B = 7;
// Límites generosos sobre la ficha del CEIBA (hasta 4 kW de FV y de salida, batería de 48 V).
const POTENCIA_MAX_W = 10_000;
const BATERIA_MAX_DV = 1_000; // 100 V
const SALIDA_MAX_V = 300;

/** Registro 1 del mapa V1.6. */
export const MODOS_ALIMENTACION: Record<number, string> = {
  0: 'sin alimentación',
  1: 'UPS',
  2: 'bypass',
  4: 'mixta',
};
/** Registro 2 del mapa V1.6. */
export const ESTADOS_BATERIA: Record<number, string> = {
  1: 'carga de ecualización',
  2: 'carga constante',
  3: 'flotación',
  4: 'descarga',
  5: 'sin funcionar',
};

export interface AlarmasInversor {
  fallaInversor: boolean;
  sobretemperatura: boolean;
  sobrecarga: boolean;
  cortoSalida: boolean;
  bateriaBaja: boolean;
  fallaFv: boolean;
  otra: boolean;
}

export interface LecturaInversor {
  secuencia: number;
  /** Hora de la medición en el dispositivo (no la de llegada). */
  horaDispositivo: Date;
  /**
   * Energía FV acumulada en Wh desde que arrancó el firmware, módulo 2^24. Estimada: el firmware suma
   * V×I de PV1 y PV2 cada 15 min, porque el inversor no da energía acumulada.
   */
  energiaFvWh: number;
  /** true en el primer mensaje tras arrancar: el contador de energía volvió a 0. */
  contadorReiniciado: boolean;
  /** true si alguna muestra de energía se perdió desde el mensaje anterior (la energía queda corta). */
  muestrasPerdidas: boolean;
  potenciaFvW: number | null;
  potenciaCargaW: number | null;
  voltajeBateriaV: number | null;
  voltajeSalidaV: number | null;
  socPct: number | null;
  /** Código del registro 1; null si no se pudo leer. */
  modoAlimentacion: number | null;
  /** Código del registro 2; null si no se pudo leer. */
  estadoBateria: number | null;
  /** null si no se pudieron leer los registros de estado. */
  alarmas: AlarmasInversor | null;
}

export type ResultadoInversor =
  | { ok: true; lectura: LecturaInversor }
  | { ok: false; motivo: RechazoInversor; detalle: string };

export function crc8(datos: Uint8Array): number {
  let crc = 0;
  for (const b of datos) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = crc & 0x80 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff;
  }
  return crc;
}

/** true si el hex tiene la forma del mensaje del inversor (tipo y CRC). Sirve para elegir decodificador. */
export function esMensajeInversor(hex: string): boolean {
  if (!/^([0-9a-fA-F]{2})+$/.test(hex) || hex.length !== BYTES * 2) return false;
  const b = Buffer.from(hex, 'hex');
  return b[0] === TIPO_INVERSOR_V1 && crc8(b.subarray(0, BYTES - 1)) === b[BYTES - 1];
}

export function decodificarInversor(
  hex: string,
  opciones: { ahora?: Date; toleranciaRelojS?: number } = {},
): ResultadoInversor {
  const rechazo = (motivo: RechazoInversor, detalle: string): ResultadoInversor => ({ ok: false, motivo, detalle });

  if (!/^([0-9a-fA-F]{2})+$/.test(hex)) return rechazo('HEX_INVALIDO', 'no es hexadecimal par');
  const b = Buffer.from(hex, 'hex');
  if (b.length !== BYTES) return rechazo('LONGITUD_INESPERADA', `${b.length} B, se esperan ${BYTES}`);
  if (b[0] !== TIPO_INVERSOR_V1) return rechazo('TIPO_DESCONOCIDO', `tipo 0x${b[0].toString(16)}`);
  const crc = crc8(b.subarray(0, BYTES - 1));
  if (crc !== b[BYTES - 1]) return rechazo('CRC_INVALIDO', `calculado ${crc}, llegó ${b[BYTES - 1]}`);

  const tiempo = b.readUInt32LE(2);
  if (tiempo < EPOCH_MINIMO) return rechazo('HORA_INVALIDA', `epoch ${tiempo}`);
  const ahoraS = Math.floor((opciones.ahora ?? new Date()).getTime() / 1000);
  if (tiempo > ahoraS + (opciones.toleranciaRelojS ?? 300)) return rechazo('HORA_FUTURA', `epoch ${tiempo}`);

  const estado = b[17];
  const telemetriaOk = (estado & 0x40) === 0;
  const u16 = (pos: number) => {
    const v = b.readUInt16LE(pos);
    return telemetriaOk && v !== SIN_DATO_U16 ? v : null;
  };
  const u8 = (pos: number) => (telemetriaOk && b[pos] !== SIN_DATO_U8 ? b[pos] : null);

  const potenciaFvW = u16(9);
  const potenciaCargaW = u16(11);
  const bateriaDv = u16(13);
  const voltajeSalidaV = u8(15);
  const socPct = u8(16);
  for (const [nombre, valor, max] of [
    ['potencia FV', potenciaFvW, POTENCIA_MAX_W],
    ['potencia de carga', potenciaCargaW, POTENCIA_MAX_W],
    ['batería (dV)', bateriaDv, BATERIA_MAX_DV],
    ['voltaje de salida', voltajeSalidaV, SALIDA_MAX_V],
    ['SOC', socPct, 100],
  ] as const) {
    if (valor !== null && valor > max) return rechazo('FUERA_DE_RANGO', `${nombre} ${valor}`);
  }

  const modo = estado & 0x07;
  const bateria = (estado >> 3) & 0x07;
  const sinEstado = modo === SIN_DATO_3B;
  const a = b[18];

  return {
    ok: true,
    lectura: {
      secuencia: b[1],
      horaDispositivo: new Date(tiempo * 1000),
      energiaFvWh: b.readUIntLE(6, 3),
      contadorReiniciado: (estado & 0x80) !== 0,
      muestrasPerdidas: (a & 0x80) !== 0,
      potenciaFvW,
      potenciaCargaW,
      voltajeBateriaV: bateriaDv === null ? null : bateriaDv / 10,
      voltajeSalidaV,
      socPct,
      modoAlimentacion: sinEstado ? null : modo,
      estadoBateria: sinEstado || bateria === SIN_DATO_3B ? null : bateria,
      alarmas: sinEstado
        ? null
        : {
            fallaInversor: (a & 0x01) !== 0,
            sobretemperatura: (a & 0x02) !== 0,
            sobrecarga: (a & 0x04) !== 0,
            cortoSalida: (a & 0x08) !== 0,
            bateriaBaja: (a & 0x10) !== 0,
            fallaFv: (a & 0x20) !== 0,
            otra: (a & 0x40) !== 0,
          },
    },
  };
}

/**
 * Energía generada entre dos mensajes consecutivos del mismo equipo, en Wh. null si el contador se
 * reinició (no se puede saber cuánto se generó antes del reinicio). Tolera la vuelta de los 24 bits.
 */
export function energiaEntre(anterior: LecturaInversor, actual: LecturaInversor): number | null {
  if (actual.contadorReiniciado) return null;
  return (actual.energiaFvWh - anterior.energiaFvWh + 0x1000000) % 0x1000000;
}
