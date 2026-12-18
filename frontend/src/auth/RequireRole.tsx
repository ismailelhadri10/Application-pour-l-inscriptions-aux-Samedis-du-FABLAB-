import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { Role } from '../api/types';
import { homeOf, useAuth } from './AuthContext';

/**
 * Garde de route par rôle.
 *  - non connecté            -> /login
 *  - connecté, autre rôle    -> renvoyé vers SON espace (la page demandée n'est jamais affichée)
 * La vraie protection reste côté serveur (403) ; ceci évite d'afficher un écran inutile.
 */
export function RequireRole({ role }: { role: Role }) {
  const { session } = useAuth();
  const location = useLocation();

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (session.role !== role) {
    return <Navigate to={homeOf(session.role)} replace />;
  }
  return <Outlet />;
}
