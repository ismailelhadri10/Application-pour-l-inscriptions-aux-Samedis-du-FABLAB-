import { useState } from 'react';
import { Etat, formatDateHeure, OperationBadge, PageHeader, StatutBadge } from '../../components/ui';
import { useHistorique } from './queries';

const OPERATIONS = ['', 'INSCRIPTION', 'ANNULATION', 'PROMOTION'];

/** Journal écrit par le trigger trg_journal_inscriptions. */
export default function HistoriquePage() {
  const { data, isLoading, error } = useHistorique();
  const [operation, setOperation] = useState('');
  const lignes = (data ?? []).filter((h) => !operation || h.operation === operation);

  return (
    <>
      <PageHeader title="Historique" subtitle="Toutes les opérations journalisées par la base (trigger), avec leur date." />
      <div className="filters">
        {OPERATIONS.map((op) => (
          <button key={op} className={`chip ${operation === op ? 'active' : ''}`} onClick={() => setOperation(op)}>
            {op || 'Toutes'}
          </button>
        ))}
      </div>
      <Etat isLoading={isLoading} error={error} vide={lignes.length === 0}>
        <div className="card table-card">
          <table>
            <thead>
              <tr><th>Date</th><th>Opération</th><th>Étudiant</th><th>Atelier / groupe</th><th>Changement de statut</th></tr>
            </thead>
            <tbody>
              {lignes.map((h) => (
                <tr key={h.idHistorique}>
                  <td data-label="Date" className="small">{formatDateHeure(h.dateOperation)}</td>
                  <td data-label="Opération"><OperationBadge operation={h.operation} /></td>
                  <td data-label="Étudiant"><strong>{h.etudiant}</strong><div className="muted small">{h.email}</div></td>
                  <td data-label="Atelier">{h.titreAtelier}<div className="muted small">{h.nomGroupe}</div></td>
                  <td data-label="Statut">
                    {h.ancienStatut ? <StatutBadge statut={h.ancienStatut} /> : <span className="muted">—</span>}
                    <span className="arrow">→</span>
                    <StatutBadge statut={h.nouveauStatut} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Etat>
    </>
  );
}
