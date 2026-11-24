import { apiFetch } from './api';
import type { Rol } from './auth';

/** Forma que devuelve /api/usuarios (solo admin). Nunca trae la contraseña. */
export interface Usuario {
  id: string;
  email: string;
  name: string;
  role: Rol;
  isActive: boolean;
  dispositivos: string[];
}
export interface DatosUsuario {
  name: string;
  role: Rol;
  dispositivos: string[];
  password?: string;
}

export const apiUsuarios = () => apiFetch<Usuario[]>('/api/usuarios');
export const apiCrearUsuario = (d: DatosUsuario & { email: string; password: string }) =>
  apiFetch<Usuario>('/api/usuarios', { method: 'POST', body: d });
export const apiCambiarUsuario = (id: string, d: Partial<DatosUsuario> & { isActive?: boolean }) =>
  apiFetch<Usuario>(`/api/usuarios/${id}`, { method: 'PATCH', body: d });
