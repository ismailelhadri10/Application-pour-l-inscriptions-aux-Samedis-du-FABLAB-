import { Navigate, Route, Routes } from 'react-router-dom';
import { homeOf, useAuth } from './auth/AuthContext';
import { RequireRole } from './auth/RequireRole';
import LoginPage from './pages/LoginPage';
import StudentLayout from './layouts/StudentLayout';
import AdminLayout from './layouts/AdminLayout';
import AccueilPage from './pages/student/AccueilPage';
import AteliersGroupesPage from './pages/student/AteliersGroupesPage';
import MesInscriptionsPage from './pages/student/MesInscriptionsPage';
import DashboardPage from './pages/admin/DashboardPage';
import EtudiantsPage from './pages/admin/EtudiantsPage';
import AteliersPage from './pages/admin/AteliersPage';
import GroupesPage from './pages/admin/GroupesPage';
import InscriptionsPage from './pages/admin/InscriptionsPage';
import HistoriquePage from './pages/admin/HistoriquePage';

/**
 * Deux espaces totalement séparés :
 *   /student/*  -> rôle ETUDIANT (layout et menu étudiant)
 *   /admin/*    -> rôle ADMIN    (layout et menu responsable)
 */
export default function App() {
  const { session } = useAuth();
  const home = session ? homeOf(session.role) : '/login';

  return (
    <Routes>
      <Route path="/login" element={session ? <Navigate to={home} replace /> : <LoginPage />} />

      <Route element={<RequireRole role="ETUDIANT" />}>
        <Route path="/student" element={<StudentLayout />}>
          <Route index element={<AccueilPage />} />
          <Route path="ateliers" element={<AteliersGroupesPage />} />
          <Route path="inscriptions" element={<MesInscriptionsPage />} />
        </Route>
      </Route>

      <Route element={<RequireRole role="ADMIN" />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="etudiants" element={<EtudiantsPage />} />
          <Route path="ateliers" element={<AteliersPage />} />
          <Route path="groupes" element={<GroupesPage />} />
          <Route path="inscriptions" element={<InscriptionsPage />} />
          <Route path="historique" element={<HistoriquePage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to={home} replace />} />
    </Routes>
  );
}
