/** Próxima ventana de satélite sobre el sitio (GET /api/pasadas/proxima, ver dispositivos.ts). */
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
