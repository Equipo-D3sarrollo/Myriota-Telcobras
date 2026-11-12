import { apiFetch } from './api';
import type { Pasada } from './pasadas';

export const apiProximaPasada = () => apiFetch<Pasada | null>('/api/pasadas/proxima');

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
