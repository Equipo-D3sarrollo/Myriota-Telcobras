/** Ventana de satélite sobre el sitio (GET /api/pasadas, ver dispositivos.ts). */
export interface Pasada {
  inicio: string;
  fin: string;
  elevacionGrados: number;
}

const MIN = 60_000;

/** "Ahora", "en 35 min", "en 2 h 10 min". Una ventana no garantiza envío: no se promete llegada. */
export function enCuanto(p: Pasada, ahora = Date.now()): string {
  if (Date.parse(p.inicio) <= ahora) return 'Ahora';
  const min = Math.ceil((Date.parse(p.inicio) - ahora) / MIN);
  if (min < 60) return `en ${min} min`;
  const h = Math.floor(min / 60);
  return h >= 24 ? `en ${Math.floor(h / 24)} d ${h % 24} h` : `en ${h} h ${min % 60} min`;
}

/** Duración de la ventana como mm:ss, igual que Device Manager. */
export function duracion(p: Pasada): string {
  const s = Math.max(0, Math.round((Date.parse(p.fin) - Date.parse(p.inicio)) / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

const diaLocal = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Título del grupo de un día: "Hoy", "Mañana" o "jueves 12 de noviembre". */
export function etiquetaDia(iso: string, ahora = Date.now()): string {
  const dias = Math.round((diaLocal(new Date(iso)) - diaLocal(new Date(ahora))) / 86_400_000);
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Mañana';
  return new Date(iso).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
}

export const horaLocal = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
