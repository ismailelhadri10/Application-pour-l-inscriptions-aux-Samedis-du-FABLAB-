import { Shell } from './Shell';

/** Espace responsable FABLAB : uniquement les pages de gestion dans le menu. */
export default function AdminLayout() {
  return (
    <Shell espace="Espace responsable" items={[
      { to: '/admin', label: 'Tableau de bord', end: true },
      { to: '/admin/etudiants', label: 'Étudiants' },
      { to: '/admin/ateliers', label: 'Ateliers' },
      { to: '/admin/groupes', label: 'Groupes' },
      { to: '/admin/inscriptions', label: 'Inscriptions' },
      { to: '/admin/historique', label: 'Historique' },
    ]} />
  );
}
