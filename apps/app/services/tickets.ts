import { apiFetch } from './api';
import type { Rol } from './auth';

/** Correo del Centro de Gestión de Telcobras, para quien no puede entrar o prefiere escribir. */
export const SOPORTE_EMAIL = 'centrodegestion@telcobras.com';

export type EstadoTicket = 'abierto' | 'respondido' | 'cerrado';
export interface Ticket {
  id: string;
  asunto: string;
  terminalId: string | null;
  estado: EstadoTicket;
  autorId: string;
  autorNombre: string;
  autorEmail: string;
  autorRol: Rol;
  creadoEn: string;
  actualizadoEn: string;
}
export interface Mensaje {
  id: string;
  autorId: string;
  autorNombre: string;
  deSoporte: boolean;
  texto: string;
  creadoEn: string;
}
export interface Hilo {
  ticket: Ticket;
  mensajes: Mensaje[];
}

export const apiTickets = () => apiFetch<Ticket[]>('/api/tickets');
export const apiTicket = (id: string) => apiFetch<Hilo>(`/api/tickets/${id}`);
export const apiCrearTicket = (d: { asunto: string; mensaje: string; terminalId: string | null }) =>
  apiFetch<Ticket>('/api/tickets', { method: 'POST', body: d });
export const apiResponder = (id: string, texto: string) =>
  apiFetch<Hilo>(`/api/tickets/${id}/mensajes`, { method: 'POST', body: { texto } });
export const apiEstadoTicket = (id: string, estado: 'abierto' | 'cerrado') =>
  apiFetch<Ticket>(`/api/tickets/${id}`, { method: 'PATCH', body: { estado } });
