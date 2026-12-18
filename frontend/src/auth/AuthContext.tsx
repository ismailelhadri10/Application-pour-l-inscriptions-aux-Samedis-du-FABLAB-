import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { api, SESSION_KEY } from '../api/client';
import type { LoginResponse, RegisterRequest, Role } from '../api/types';

/** Session de l'utilisateur connecté (contenu de la réponse de /api/auth/login). */
export type Session = LoginResponse;

interface AuthContextValue {
  session: Session | null;
  login: (email: string, password: string) => Promise<Session>;
  register: (data: RegisterRequest) => Promise<Session>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Page d'accueil de chaque rôle : les deux espaces sont totalement séparés. */
export function homeOf(role: Role): string {
  return role === 'ADMIN' ? '/admin' : '/student';
}

function lireSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as Session;
    // Jeton expiré : on ne le réutilise pas.
    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(lireSession);

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await api.post<LoginResponse>('/api/auth/login', { email, password });
    localStorage.setItem(SESSION_KEY, JSON.stringify(data));
    setSession(data);
    return data;
  }, []);

  /** Création de compte étudiant : l'API renvoie directement une session (connexion automatique). */
  const register = useCallback(async (req: RegisterRequest) => {
    const { data } = await api.post<LoginResponse>('/api/auth/register', req);
    localStorage.setItem(SESSION_KEY, JSON.stringify(data));
    setSession(data);
    return data;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setSession(null);
  }, []);

  const value = useMemo(() => ({ session, login, register, logout }), [session, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans <AuthProvider>');
  return ctx;
}
