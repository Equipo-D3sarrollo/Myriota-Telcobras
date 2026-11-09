/**
 * Decodificador del mensaje de la aplicación de referencia "tracker" de Myriota (FlexSense).
 * Formato (little-endian): seq u8, hora u32 (epoch UTC), lat i32 ×1e-7, lon i32 ×1e-7,
 * temperatura i16 ×0,01 °C y, desde la v1.6.0, batería i16 en mV. Ver docs/04-formato-del-mensaje.md.
 * El firmware 1.4.1 manda 15 B y el módulo/firmware completa hasta 20 B con 0xCC.
 */
export type RechazoTracker =
  | 'HEX_INVALIDO'
  | 'LONGITUD_INESPERADA'
  | 'HORA_INVALIDA'
  | 'HORA_FUTURA'
  | 'FUERA_DE_RANGO';

export interface LecturaTracker {
  secuencia: number;
  /** Hora de la medición en el dispositivo (no la de llegada). */
  horaDispositivo: Date;
  /** null si el equipo no tuvo posición GPS (lat 0). Nunca se muestra una ubicación sin fix. */
  latitud: number | null;
  longitud: number | null;
  temperaturaC: number;
  /** null si el firmware no reporta batería (v1.4.1). */
  bateriaMv: number | null;
}

export type ResultadoTracker =
  | { ok: true; lectura: LecturaTracker }
  | { ok: false; motivo: RechazoTracker; detalle: string };

const MIN_BYTES = 15;
const MAX_BYTES = 20;
const EPOCH_MINIMO = 1_577_836_800; // 2020-01-01
const TEMP_MIN_C = -40;
const TEMP_MAX_C = 85;
const BATERIA_MAX_MV = 5000;

export function decodificarTracker(
  hex: string,
  opciones: { ahora?: Date; toleranciaRelojS?: number } = {},
): ResultadoTracker {
  const rechazo = (motivo: RechazoTracker, detalle: string): ResultadoTracker => ({
    ok: false,
    motivo,
    detalle,
  });

  if (!/^([0-9a-fA-F]{2})+$/.test(hex)) return rechazo('HEX_INVALIDO', 'no es hexadecimal par');
  const b = Buffer.from(hex, 'hex');
  if (b.length < MIN_BYTES || b.length > MAX_BYTES) {
    return rechazo('LONGITUD_INESPERADA', `${b.length} B, se esperan ${MIN_BYTES} a ${MAX_BYTES}`);
  }

  const tiempo = b.readUInt32LE(1);
  if (tiempo < EPOCH_MINIMO) return rechazo('HORA_INVALIDA', `epoch ${tiempo}`);
  const ahoraS = Math.floor((opciones.ahora ?? new Date()).getTime() / 1000);
  if (tiempo > ahoraS + (opciones.toleranciaRelojS ?? 300)) {
    return rechazo('HORA_FUTURA', `epoch ${tiempo}`);
  }

  const lat = b.readInt32LE(5) * 1e-7;
  const lon = b.readInt32LE(9) * 1e-7;
  // Sin fix GPS el equipo manda lat 0 y una longitud sin sentido: se descarta la ubicación, no el mensaje.
  const conFix = lat !== 0;
  if (conFix && (Math.abs(lat) > 90 || Math.abs(lon) > 180)) {
    return rechazo('FUERA_DE_RANGO', `ubicación ${lat}, ${lon}`);
  }

  const temperaturaC = b.readInt16LE(13) * 0.01;
  if (temperaturaC < TEMP_MIN_C || temperaturaC > TEMP_MAX_C) {
    return rechazo('FUERA_DE_RANGO', `temperatura ${temperaturaC} °C`);
  }

  // v1.6.0: batería en bytes 15-16. v1.4.1: esos bytes son relleno 0xCC (o no existen).
  let bateriaMv: number | null = null;
  if (b.length >= 17 && !(b[15] === 0xcc && b[16] === 0xcc)) {
    bateriaMv = b.readInt16LE(15);
    if (bateriaMv < 0 || bateriaMv > BATERIA_MAX_MV) {
      return rechazo('FUERA_DE_RANGO', `batería ${bateriaMv} mV`);
    }
  }

  return {
    ok: true,
    lectura: {
      secuencia: b[0],
      horaDispositivo: new Date(tiempo * 1000),
      latitud: conFix ? lat : null,
      longitud: conFix ? lon : null,
      temperaturaC: Math.round(temperaturaC * 100) / 100,
      bateriaMv,
    },
  };
}
