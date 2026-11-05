import { apiFetch, ApiError } from './api';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'viewer';
}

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
