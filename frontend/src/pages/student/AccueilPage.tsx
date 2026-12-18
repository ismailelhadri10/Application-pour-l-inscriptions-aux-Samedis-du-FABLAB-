import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Etat, formatDate, PageHeader, StatutBadge } from '../../components/ui';
import { useMesInscriptions } from './queries';

export default function AccueilPage() {
  const { session } = useAuth();
  const { data, isLoading, error } = useMesInscriptions();
  const actives = (data ?? []).filter((i) => i.statut !== 'ANNULEE');
  const confirmees = actives.filter((i) => i.statut === 'CONFIRMEE').length;
  const attente = actives.filter((i) => i.statut === 'ATTENTE').length;

  return (
    <>
      <PageHeader title={`Bonjour ${session?.prenom ?? ''}`}
                  subtitle="Chaque samedi, le FABLAB organise des ateliers pratiques en petits groupes." />

      <div className="kpis">
        <div className="kpi"><span>Inscriptions confirmées</span><strong>{confirmees}</strong></div>
        <div className="kpi"><span>En liste d'attente</span><strong>{attente}</strong></div>
      </div>

      <div className="card">
        <div className="card-title">
          <h2>Mes prochains ateliers</h2>
          <Link to="/student/ateliers" className="btn btn-primary btn-sm">Voir les ateliers</Link>
        </div>
        <Etat isLoading={isLoading} error={error} vide={actives.length === 0}>
          <ul className="list">
            {actives.map((i) => (
              <li key={i.idInscription}>
                <div>
                  <strong>{i.titreAtelier}</strong>
                  <div className="muted small">{i.nomGroupe} · {formatDate(i.dateAtelier)}</div>
                </div>
                <div className="row-end">
                  {i.positionAttente && <span className="muted small">position {i.positionAttente}</span>}
                  <StatutBadge statut={i.statut} />
                </div>
              </li>
            ))}
          </ul>
        </Etat>
      </div>

      <div className="card info">
        <h2>Comment ça marche ?</h2>
        <ul className="bullets">
          <li>S'il reste une place dans le groupe, votre inscription est <strong>confirmée</strong>.</li>
          <li>Si le groupe est complet, vous êtes placé(e) en <strong>liste d'attente</strong>, dans l'ordre des demandes.</li>
          <li>Quand un inscrit se désiste, le premier en attente obtient <strong>automatiquement</strong> la place.</li>
        </ul>
      </div>
    </>
  );
}
