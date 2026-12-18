import { Shell } from './Shell';

/** Espace étudiant : uniquement les pages étudiantes dans le menu. */
export default function StudentLayout() {
  return (
    <Shell espace="Espace étudiant" items={[
      { to: '/student', label: 'Accueil', end: true },
      { to: '/student/ateliers', label: 'Ateliers et groupes' },
      { to: '/student/inscriptions', label: 'Mes inscriptions' },
    ]} />
  );
}
