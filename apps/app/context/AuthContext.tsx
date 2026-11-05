import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { setNativeToken, setUnauthorizedHandler } from '../services/api';
import { apiLogin, apiLogout, apiMe, type AuthUser } from '../services/auth';
import { tokenStore } from '../services/token-store';

type Status = 'loading' | 'signedOut' | 'signedIn';

interface AuthValue {
  status: Status;
  user: AuthUser | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);
const isWeb = Platform.OS === 'web';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);

  const clearLocal = useCallback(async () => {
    setNativeToken(null);
    if (!isWeb) await tokenStore.clear().catch(() => undefined);
    setUser(null);
    setStatus('signedOut');
  }, []);

  // Restaurar sesión: en web la cookie viaja sola; en nativo se recupera el token guardado.
  useEffect(() => {
    setUnauthorizedHandler(() => void clearLocal());
    (async () => {
      try {
        if (!isWeb) {
          const saved = await tokenStore.get();
          if (!saved) return setStatus('signedOut');
          setNativeToken(saved);
        }
        const { user: me } = await apiMe();
        setUser(me);
        setStatus('signedIn');
      } catch {
        await clearLocal();
      }
    })();
    return () => setUnauthorizedHandler(null);
  }, [clearLocal]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { user: me, token } = await apiLogin(email, password);
    if (!isWeb && token) {
      setNativeToken(token);
      await tokenStore.set(token);
    }
    setUser(me);
    setStatus('signedIn');
  }, []);

  const signOut = useCallback(async () => {
    await apiLogout().catch(() => undefined);
    await clearLocal();
  }, [clearLocal]);

  const value = useMemo(() => ({ status, user, signIn, signOut }), [status, user, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>.');
  return ctx;
}
