import { API_BASE_URL, ApiError, apiFetch } from './api';
import type { Pasada } from './pasadas';

export const apiPasadas = () => apiFetch<Pasada[]>('/api/pasadas');

/** Forma que devuelve GET /api/dispositivos (datos de dominio, nunca el mensaje crudo). */
export interface Lectura {
  horaDispositivo: string;
  horaLlegada: string;
  temperaturaC: number;
  bateriaMv: number | null;
  latitud: number | null;
  longitud: number | null;
}
export interface Dispositivo {
  terminalId: string;
  ultima: Lectura;
}

export const apiDispositivos = () => apiFetch<Dispositivo[]>('/api/dispositivos');
export const apiLecturas = (id: string, limite = 5) =>
  apiFetch<Lectura[]>(`/api/dispositivos/${id}/lecturas?limite=${limite}`);

/**
 * Descarga el informe CSV (solo web). Se pide con fetch y no con un enlace para poder mostrar el
 * error (rango inválido, sin permiso) en la pantalla en lugar de una página en blanco.
 */
export async function descargarInforme(id: string, desde: string, hasta: string): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/api/dispositivos/${id}/informe?desde=${desde}&hasta=${hasta}`, {
      credentials: 'include',
    });
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor.');
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: unknown };
    throw new ApiError(res.status, typeof body.message === 'string' ? body.message : `Error ${res.status}`);
  }
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = `informe_${id}_${desde}_${hasta}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000); // revocar al instante puede cortar la descarga
}
