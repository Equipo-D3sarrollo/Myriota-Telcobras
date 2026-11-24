import { apiFetch, ApiError } from './api';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Rol;
}

/** admin: todo. usuario: solo sus dispositivos. cnm: Centro Nacional de Monitoreo, ve todo sin gestionar. */
export type Rol = 'admin' | 'usuario' | 'cnm';
export const ROL_ETIQUETA: Record<Rol, string> = {
  admin: 'Administrador',
  usuario: 'Usuario',
  cnm: 'Centro Nacional de Monitoreo',
};

export async function apiLogin(email: string, password: string): Promise<{ user: AuthUser; token?: string }> {
  try {
    return await apiFetch('/api/auth/login', { method: 'POST', body: { email, password } });
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.status === 401) throw new ApiError(401, 'Correo o contraseña incorrectos.');
      if (e.status === 429) throw new ApiError(429, 'Demasiados intentos. Espera un minuto e inténtalo de nuevo.');
      if (e.status === 400) throw new ApiError(400, 'Revisa que el correo tenga un formato válido.');
    }
    throw e;
  }
}

export const apiMe = () => apiFetch<{ user: AuthUser }>('/api/auth/me');

export const apiLogout = () => apiFetch<void>('/api/auth/logout', { method: 'POST' });
