import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * En un dispositivo físico debe ser la IP LAN del backend (app.json → extra.apiBaseUrl), no localhost.
 * En la web de producción EXPO_PUBLIC_API_BASE_URL="" (se fija al exportar): misma URL que la web, vía el proxy.
 */
export const API_BASE_URL: string =
  process.env.EXPO_PUBLIC_API_BASE_URL ??
  (Constants.expoConfig?.extra as { apiBaseUrl?: string } | undefined)?.apiBaseUrl ??
  'http://localhost:4000';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Solo en nativo: en web la sesión es una cookie httpOnly que JavaScript no puede ver. */
let nativeToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setNativeToken(token: string | null): void {
  nativeToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

export async function apiFetch<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  // Sin esta cabecera el servidor rechaza los cambios hechos con la cookie de sesión (CSRF).
  const headers: Record<string, string> = { 'X-Requested-With': 'myriota' };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (Platform.OS !== 'web') {
    headers['X-Client'] = 'native';
    if (nativeToken) headers.Authorization = `Bearer ${nativeToken}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: 'include',
    });
  } catch {
    // Un fallo de red no es una credencial mala: decirlo así manda a revisar la contraseña.
    throw new ApiError(0, 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.');
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: unknown };
    const message = typeof body.message === 'string' ? body.message : `Error ${res.status}`;
    // 401 fuera del login = sesión vencida o desactivada: limpiar y volver al login.
    if (res.status === 401 && !path.startsWith('/api/auth/login')) onUnauthorized?.();
    throw new ApiError(res.status, message);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}
