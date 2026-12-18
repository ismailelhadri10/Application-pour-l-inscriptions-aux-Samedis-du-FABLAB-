import axios, { AxiosError } from 'axios';
import type { ApiError } from './types';

const STORAGE_KEY = 'fablab.session';

/** Client HTTP unique. Les URL sont relatives (/api/...) : proxy Vite en dev, nginx en prod. */
export const api = axios.create({ baseURL: '' });

// Intercepteur de requête : ajoute "Authorization: Bearer <jwt>" si l'utilisateur est connecté.
api.interceptors.request.use((config) => {
  const token = lireToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Intercepteur de réponse : jeton expiré/invalide (401) -> on oublie la session et on revient au login.
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const isLogin = error.config?.url?.includes('/api/auth/login');
    if (error.response?.status === 401 && !isLogin) {
      localStorage.removeItem(STORAGE_KEY);
      window.location.assign('/login');
    }
    return Promise.reject(error);
  },
);

function lireToken(): string | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw).token as string) : null;
  } catch {
    return null;
  }
}

export const SESSION_KEY = STORAGE_KEY;

/** Message français à afficher : celui renvoyé par la base via l'API, sinon un message générique. */
export function messageErreur(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as ApiError | undefined;
    if (data?.message) {
      return data.message;
    }
    if (!error.response) {
      return 'Serveur injoignable. Vérifiez que l\u2019API est démarrée.';
    }
  }
  return 'Une erreur inattendue est survenue.';
}
