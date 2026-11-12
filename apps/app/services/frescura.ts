/** Cuán viejo es el último dato. Pura (sin React) para probarla con node --test. */
export type Frescura = 'live' | 'idle' | 'stale' | 'unknown';

const HORA = 3_600_000;
// UltraLite: el equipo envía cada 6 h (4 al día) y el 90 % llega en 8 h, así que hasta 14 h es normal.
export const LIVE_MAX_MS = 14 * HORA;
// Vida máxima de un mensaje en la red: 31 h. Pasado envío + 31 h el equipo se considera congelado.
export const IDLE_MAX_MS = 37 * HORA;

function edadMs(horaIso: string | null, ahora: number): number | null {
  if (!horaIso) return null;
  const t = Date.parse(horaIso);
  if (Number.isNaN(t)) return null;
  const edad = ahora - t;
  return edad < -5 * 60_000 ? null : Math.max(edad, 0); // reloj adelantado: no es confiable
}

export function frescura(horaIso: string | null, ahora = Date.now()): Frescura {
  const edad = edadMs(horaIso, ahora);
  if (edad === null) return 'unknown';
  if (edad <= LIVE_MAX_MS) return 'live';
  return edad <= IDLE_MAX_MS ? 'idle' : 'stale';
}

export function haceCuanto(horaIso: string | null, ahora = Date.now()): string {
  const edad = edadMs(horaIso, ahora);
  if (edad === null) return 'sin hora confiable';
  const min = Math.floor(edad / 60_000);
  if (min < 1) return 'hace menos de 1 min';
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return `hace ${h} h`;
  return `hace ${Math.floor(h / 24)} días`;
}
